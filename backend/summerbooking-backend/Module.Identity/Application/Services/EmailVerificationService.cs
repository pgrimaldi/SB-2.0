using BuildingBlocks.Application.Validation;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Module.Identity.Application.Abstractions;
using Module.Identity.Application.Dtos;
using Module.Identity.Application.Validators;
using Module.Identity.Domain;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Notification;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;

namespace Module.Identity.Application.Services;

/// <summary>
/// Verifica dell'email dei clienti finali: link monouso inviato all'indirizzo dell'account. Finché l'indirizzo non è
/// verificato le schede cliente degli stabilimenti con la stessa email restano fuori dall'area cliente, perché chiunque può
/// registrarsi con l'email di un altro.
/// </summary>
public sealed class EmailVerificationService
{
	private readonly IAccountRepository _accounts;
	private readonly IAuthChallengeRepository _challenges;
	private readonly IUnitOfWork _uow;
	private readonly ISecureTokenGenerator _generator;
	private readonly IAttemptThrottle _throttle;
	private readonly ITransactionalEmailSender _email;
	private readonly IAuditTrail _audit;
	private readonly SessionFactory _sessions;
	private readonly CurrentAccount _current;
	private readonly IdentityAuthOptions _options;
	private readonly IDateTimeProvider _clock;
	private readonly VerifyEmailRequestValidator _validator;
	private readonly ILogger<EmailVerificationService> _logger;

	public EmailVerificationService(
		IAccountRepository accounts, IAuthChallengeRepository challenges, IUnitOfWork uow, ISecureTokenGenerator generator,
		IAttemptThrottle throttle, ITransactionalEmailSender email, IAuditTrail audit, SessionFactory sessions,
		CurrentAccount current, IOptions<IdentityAuthOptions> options, IDateTimeProvider clock,
		VerifyEmailRequestValidator validator, ILogger<EmailVerificationService> logger)
	{
		_accounts = accounts;
		_challenges = challenges;
		_uow = uow;
		_generator = generator;
		_throttle = throttle;
		_email = email;
		_audit = audit;
		_sessions = sessions;
		_current = current;
		_options = options.Value;
		_clock = clock;
		_validator = validator;
		_logger = logger;
	}

	/// <summary>Nuovo link richiesto dal cliente loggato; nessun effetto se l'indirizzo è già verificato.</summary>
	public async Task ResendAsync(CancellationToken ct = default)
	{
		_current.ForbidWhenImpersonated();
		var account = await _current.GetAsync(ct);
		if (account.IsEmailVerified || account.Role.Code != RoleCodes.Consumer)
			return;

		var key = ThrottleKey(account);
		var wait = await _throttle.GetRemainingBlockAsync([key], ct);
		if (wait > TimeSpan.Zero)
			throw AuthService.TooManyAttempts(IdentityErrors.TooManyAttempts, wait);
		var window = TimeSpan.FromMinutes(_options.EmailVerificationWindowMinutes);
		await _throttle.RegisterFailureAsync(key, new ThrottlePolicy(_options.EmailVerificationMaxPerWindow, window, window, window, SecurityEvents.EmailFlood), ct);

		await SendAsync(account, ct);
	}

	/// <summary>
	/// Invia il link di verifica all'indirizzo attuale e rende inutili quelli precedenti. Un invio fallito non blocca chi
	/// chiama (registrazione, login social): il cliente può chiederne un altro.
	/// </summary>
	internal async Task SendAsync(Account account, CancellationToken ct)
	{
		var frontendUrl = _options.FrontendUrls.GetValueOrDefault(ClientApps.Customer);
		if (string.IsNullOrEmpty(frontendUrl))
		{
			_logger.LogWarning("Indirizzo dell'app cliente non configurato: link di verifica non inviato all'account {UserId}", account.PublicId);
			return;
		}

		var now = _clock.UtcNow;
		foreach (var open in await _challenges.ListOpenAsync(account.Id, AuthChallengePurpose.EmailVerification, ct))
			open.Invalidate(AuthChallengeInvalidation.Superseded, now);

		var token = _generator.NewOpaqueToken();
		_challenges.Add(AuthChallenge.Create(
			account.Id, AuthChallengePurpose.EmailVerification, AuthChallengeChannel.Email, _generator.Hash(token),
			account.Email, 1, now.AddHours(_options.EmailVerificationHours), _sessions.ClientIp));
		await _uow.SaveChangesAsync(ct);

		try
		{
			await _email.SendAsync(new TransactionalEmail(
				TransactionalEmailKind.EmailVerification, account.Email, SupportedLanguages.Code(account.Language),
				new Dictionary<string, string>
				{
					[EmailPlaceholders.FirstName] = account.FirstName ?? string.Empty,
					[EmailPlaceholders.VerifyUrl] = $"{frontendUrl.TrimEnd('/')}/verify-email?token={Uri.EscapeDataString(token)}",
					[EmailPlaceholders.Hours] = _options.EmailVerificationHours.ToString(),
				}), ct);
		}
		catch (Exception ex)
		{
			_logger.LogWarning(ex, "Link di verifica dell'email non inviato all'account {UserId}", account.PublicId);
		}
	}

	/// <summary>Conferma dal link: vale solo per l'indirizzo a cui è stato spedito.</summary>
	public async Task ConfirmAsync(VerifyEmailRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var now = _clock.UtcNow;

		var challenge = await _challenges.FindBySecretHashAsync(AuthChallengePurpose.EmailVerification, _generator.Hash(request.Token), ct);
		if (challenge is null || !challenge.IsUsable(now))
			throw DomainException.BadRequest(IdentityErrors.EmailVerificationInvalid);

		var account = await _accounts.GetByIdAsync(challenge.UserId, ct);
		if (account is null || !string.Equals(challenge.DeliveryTarget, account.Email, StringComparison.OrdinalIgnoreCase))
			throw DomainException.BadRequest(IdentityErrors.EmailVerificationInvalid);

		challenge.Consume(now);
		account.MarkEmailVerified(now);
		await _uow.SaveChangesAsync(ct);
		await _throttle.ResetAsync(ThrottleKey(account), ct);

		await _audit.RecordAsync(new AuditEntry(
			AuditCategory.Security, IdentityAudit.Module, IdentityAudit.EmailVerified,
			TargetType: IdentityAudit.Targets.User, TargetId: account.PublicId, ActorUserId: account.PublicId,
			ActorKind: AuditActorKind.User, ActorNameSnapshot: account.FullName, ActorRoleSnapshot: account.Role.Code), ct);
	}

	private static string ThrottleKey(Account account) => "verify-email:" + account.PublicId;
}
