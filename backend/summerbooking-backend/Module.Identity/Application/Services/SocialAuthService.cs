using BuildingBlocks.Application.Validation;
using Microsoft.Extensions.Options;
using Module.Identity.Application.Abstractions;
using Module.Identity.Application.Dtos;
using Module.Identity.Application.Validators;
using Module.Identity.Domain;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;
using Shared.Contracts.Audit;
using Microsoft.Extensions.Logging;
using Shared.Contracts.Errors;
using Shared.Contracts.Notification;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;
using Shared.Utils;

namespace Module.Identity.Application.Services;

/// <summary>
/// Login con Google, Apple e Facebook. Il token del provider è sempre verificato lato server; il primo
/// accesso crea un account consumer. L'account si riconosce dall'id del provider, non dall'email
/// (Apple può non mandarla dopo la prima autorizzazione).
/// </summary>
public sealed class SocialAuthService
{
	private readonly ISocialIdentityVerifier _verifier;
	private readonly IAccountRepository _accounts;
	private readonly IRoleRepository _roles;
	private readonly AuthService _auth;
	private readonly RegistrationService _registration;
	private readonly SessionFactory _sessions;
	private readonly ITransactionalEmailSender _email;
	private readonly ILogger<SocialAuthService> _logger;
	private readonly IAuditTrail _audit;
	private readonly IdentityAuthOptions _options;
	private readonly IDateTimeProvider _clock;
	private readonly SocialLoginRequestValidator _validator;

	public SocialAuthService(
		ISocialIdentityVerifier verifier, IAccountRepository accounts, IRoleRepository roles, AuthService auth,
		RegistrationService registration, SessionFactory sessions, ITransactionalEmailSender email, IAuditTrail audit,
		IOptions<IdentityAuthOptions> options, IDateTimeProvider clock, SocialLoginRequestValidator validator,
		ILogger<SocialAuthService> logger)
	{
		_sessions = sessions;
		_email = email;
		_logger = logger;
		_verifier = verifier;
		_accounts = accounts;
		_roles = roles;
		_auth = auth;
		_registration = registration;
		_audit = audit;
		_options = options.Value;
		_clock = clock;
		_validator = validator;
	}

	public async Task<LoginResult> LoginAsync(LoginMethod provider, SocialLoginRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);

		var identity = await _verifier.VerifyAsync(provider, request.Token, ct);
		if (identity is null)
		{
			await _audit.RecordAsync(new AuditEntry(AuditCategory.Security, IdentityAudit.Module, IdentityAudit.LoginFailed, AuditOutcome.Failed,
				Metadata: new Dictionary<string, object?> { ["method"] = Codes.Of(provider) }), ct);
			throw DomainException.Unauthorized(IdentityErrors.SocialTokenInvalid);
		}

		var account = await _accounts.FindByProviderAsync(provider, identity.Subject, ct);
		var created = false;
		bool? claimed = null;

		// Account esistente con la stessa email, garantita dal provider: se l'email era già verificata è la stessa persona e il
		// provider si aggiunge; se non lo era, chi l'ha creato non ha mai dimostrato di possedere la casella e l'account passa a
		// chi la possiede, senza la password e senza le sessioni di prima.
		if (account is null && identity.EmailVerified && identity.Email is { } verifiedEmail)
		{
			account = await _accounts.FindByEmailAsync(verifiedEmail, ct);
			if (account is not null)
			{
				await EnsureSocialAllowedAsync(account, provider, ct);
				claimed = !account.IsEmailVerified;
				if (claimed.Value)
				{
					account.ClaimByEmailOwner(provider, identity.Subject, _clock.UtcNow);
					await _sessions.RevokeAllAsync(account, RefreshRevokeReason.PasswordChanged, ct);
				}
				else
					account.LinkProvider(provider, identity.Subject);
			}
		}

		// Il provider garantisce che la casella è di chi entra: vale come verifica se è l'indirizzo dell'account.
		if (account is not null && identity.EmailVerified
			&& string.Equals(identity.Email, account.Email, StringComparison.OrdinalIgnoreCase))
			account.MarkEmailVerified(_clock.UtcNow);

		if (account is null)
		{
			account = await CreateConsumerAsync(provider, identity, request, ct);
			created = true;
		}

		await EnsureSocialAllowedAsync(account, provider, ct);
		var result = await _auth.CompleteAuthenticationAsync(account, provider, request.Remember, request.App, ct);

		if (created)
			await _registration.AfterRegistrationAsync(account, newsletterConsent: false, ct);
		if (claimed is { } passedToOwner)
			await AfterLinkAsync(account, provider, passedToOwner, ct);

		return result;
	}

	/// <summary>Avviso al cliente e traccia nel registro: il collegamento di un nuovo accesso non deve passare inosservato.</summary>
	private async Task AfterLinkAsync(Account account, LoginMethod provider, bool claimed, CancellationToken ct)
	{
		try
		{
			await _email.SendAsync(new TransactionalEmail(TransactionalEmailKind.LoginMethodLinked, account.Email,
				SupportedLanguages.Code(account.Language),
				new Dictionary<string, string>
				{
					[EmailPlaceholders.FirstName] = account.FirstName ?? string.Empty,
					[EmailPlaceholders.Provider] = ProviderName(provider),
				}), ct);
		}
		catch (Exception ex)
		{
			_logger.LogWarning(ex, "Avviso di accesso collegato non inviato all'account {UserId}", account.PublicId);
		}

		await _audit.RecordAsync(new AuditEntry(AuditCategory.Security, IdentityAudit.Module, IdentityAudit.LoginMethodLinked,
			TargetType: IdentityAudit.Targets.User, TargetId: account.PublicId, ActorUserId: account.PublicId,
			ActorKind: AuditActorKind.User, ActorNameSnapshot: account.FullName, ActorRoleSnapshot: account.Role.Code,
			Metadata: new Dictionary<string, object?> { ["method"] = Codes.Of(provider), ["claimedUnverifiedAccount"] = claimed }), ct);
	}

	private static string ProviderName(LoginMethod provider) => provider switch
	{
		LoginMethod.Google => "Google",
		LoginMethod.Apple => "Apple",
		LoginMethod.Facebook => "Facebook",
		_ => Codes.Of(provider),
	};

	/// <summary>
	/// Staff e systemadmin entrano solo con la password (e il secondo fattore): un account social compromesso o collegato per
	/// email non deve aprire il gestionale né il back-office.
	/// </summary>
	private async Task EnsureSocialAllowedAsync(Account account, LoginMethod provider, CancellationToken ct)
	{
		if (!account.Role.IsStaff && account.Role.Code != RoleCodes.SystemAdmin)
			return;

		await _audit.RecordAsync(new AuditEntry(AuditCategory.Security, IdentityAudit.Module, IdentityAudit.LoginAppDenied, AuditOutcome.Failed,
			PropertyId: account.PropertyId, TargetType: IdentityAudit.Targets.User, TargetId: account.PublicId,
			Metadata: new Dictionary<string, object?> { ["method"] = Codes.Of(provider), ["reason"] = "social_not_allowed" }), ct);
		throw DomainException.Forbidden(IdentityErrors.SocialLoginNotAllowed);
	}

	private async Task<Account> CreateConsumerAsync(LoginMethod provider, SocialIdentity identity, SocialLoginRequest request, CancellationToken ct)
	{
		var email = identity.Email ?? request.Email?.Trim()
			?? throw DomainException.Unprocessable(IdentityErrors.SocialEmailRequired);

		// Un'email non verificata dal provider non può agganciarsi a un account esistente.
		if (await _accounts.EmailExistsAsync(email, ct: ct))
			throw DomainException.Conflict(IdentityErrors.EmailTaken);

		if (!request.TermsAccepted)
			throw new ValidationFailedException("termsAccepted", ValidationErrorCodes.MustAccept);

		var consumerRole = await _roles.GetByCodeAsync(RoleCodes.Consumer, ct)
			?? throw new InvalidOperationException("Ruolo consumer mancante nel seed.");
		SupportedLanguages.TryParse(request.Language, out var language);

		var account = Account.RegisterFromSocial(
			provider, identity.Subject, email,
			PersonNames.SafeOrNull(identity.FirstName) ?? request.FirstName, PersonNames.SafeOrNull(identity.LastName) ?? request.LastName,
			identity.PictureUrl, identity.EmailVerified && identity.Email is not null, language, consumerRole.Id,
			_options.TermsVersion, _clock.UtcNow);
		_accounts.Add(account);
		return account;
	}
}
