using System.Globalization;
using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Microsoft.Extensions.Options;
using Module.Identity.Application.Abstractions;
using Module.Identity.Application.Dtos;
using Module.Identity.Application.Validators;
using Module.Identity.Domain;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Events;
using Shared.Contracts.Identity;
using Shared.Contracts.Notification;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;
using Shared.Utils;

namespace Module.Identity.Application.Services;

/// <summary>Profilo, password, preferenze, sessioni e chiusura dell'account dell'utente autenticato.</summary>
public sealed class MeService
{
	private readonly CurrentAccount _current;
	private readonly IPropertySecuritySettingsRepository _security;
	private readonly ISubscriptionRepository _subscriptions;
	private readonly IRefreshTokenRepository _tokens;
	private readonly IAuthChallengeRepository _challenges;
	private readonly ICustomerRepository _customers;
	private readonly IBathhouseLikeRepository _likes;
	private readonly IAccountRepository _accounts;
	private readonly IUnitOfWork _uow;
	private readonly IPasswordHasher _hasher;
	private readonly ISecureTokenGenerator _generator;
	private readonly IAttemptThrottle _throttle;
	private readonly ISocialIdentityVerifier _socialVerifier;
	private readonly IFileUrlResolver _files;
	private readonly SessionFactory _sessions;
	private readonly PasswordResetLinks _resetLinks;
	private readonly ITransactionalEmailSender _email;
	private readonly IIntegrationEventPublisher _events;
	private readonly IAuditTrail _audit;
	private readonly IRequestLanguage _language;
	private readonly IdentityAuthOptions _options;
	private readonly IDateTimeProvider _clock;
	private readonly UpdateMeRequestValidator _updateValidator;
	private readonly ChangePasswordRequestValidator _passwordValidator;
	private readonly UpdatePreferencesRequestValidator _preferencesValidator;

	public MeService(
		CurrentAccount current, IPropertySecuritySettingsRepository security, ISubscriptionRepository subscriptions,
		IRefreshTokenRepository tokens, IAuthChallengeRepository challenges, ICustomerRepository customers,
		IBathhouseLikeRepository likes, IAccountRepository accounts, IUnitOfWork uow, IPasswordHasher hasher,
		ISecureTokenGenerator generator, IAttemptThrottle throttle, ISocialIdentityVerifier socialVerifier,
		IFileUrlResolver files, SessionFactory sessions, PasswordResetLinks resetLinks, ITransactionalEmailSender email,
		IIntegrationEventPublisher events, IAuditTrail audit, IRequestLanguage language, IOptions<IdentityAuthOptions> options,
		IDateTimeProvider clock, UpdateMeRequestValidator updateValidator, ChangePasswordRequestValidator passwordValidator,
		UpdatePreferencesRequestValidator preferencesValidator)
	{
		_current = current;
		_security = security;
		_subscriptions = subscriptions;
		_tokens = tokens;
		_challenges = challenges;
		_customers = customers;
		_likes = likes;
		_accounts = accounts;
		_uow = uow;
		_hasher = hasher;
		_generator = generator;
		_throttle = throttle;
		_socialVerifier = socialVerifier;
		_files = files;
		_sessions = sessions;
		_resetLinks = resetLinks;
		_email = email;
		_events = events;
		_audit = audit;
		_language = language;
		_options = options.Value;
		_clock = clock;
		_updateValidator = updateValidator;
		_passwordValidator = passwordValidator;
		_preferencesValidator = preferencesValidator;
	}

	/// <summary>
	/// Contatore della password attuale chiesta dall'area personale, uno per account e comune a tutte le sue API: separato
	/// da quello del login, così chi ha una sessione rubata non può bloccare l'accesso del titolare sbagliando apposta qui.
	/// </summary>
	private static string ReauthThrottleKey(Guid userId) => "reauth:" + userId.ToString("N");

	/// <summary>Codici mandati per il cambio dell'email, contati per account.</summary>
	private static string EmailChangeThrottleKey(Guid userId) => "email-change:" + userId.ToString("N");

	public async Task<MeDto> GetAsync(CancellationToken ct = default) => await ToDtoAsync(await _current.GetAsync(ct), ct);

	/// <summary>
	/// Popup Account: tutti i dati in una volta, con la riga dell'account bloccata dal controllo della versione al
	/// salvataggio. Email, cellulare e verifica in due passaggi chiedono la password attuale; la nuova email anche il codice
	/// mandato al nuovo indirizzo, in due passi: il primo non salva niente e manda il codice.
	/// </summary>
	/// <param name="expectedVersion">Versione di <c>If-Match</c>; null se l'header manca.</param>
	/// <param name="currentRefreshToken">Refresh del cookie: riconosce la sessione da tenere quando si chiudono le altre.</param>
	public async Task<UpdateMeResult> UpdateAsync(
		UpdateMeRequest request, string? expectedVersion, string? currentRefreshToken, CancellationToken ct = default)
	{
		// Chi impersona non conosce la password del titolare e non deve poter cambiare email o verifica in due passaggi.
		ForbidWhenImpersonated();
		_updateValidator.EnsureValid(request);
		if (expectedVersion is null)
			throw DomainException.PreconditionRequired(CommonErrorCodes.PreconditionRequired);

		var email = request.Email!.Trim();
		var phone = Clean(request.Phone);
		var phoneCountryCode = phone is null ? null : Clean(request.PhoneCountryCode);
		var now = _clock.UtcNow;

		Account account;
		string previousEmail;
		bool emailChanged;
		bool twoFactorChanged;
		SessionResult? session = null;
		await using (var tx = await _uow.BeginTransactionAsync(ct))
		{
			account = await _current.GetLockedAsync(ct);
			VersionTag.EnsureMatches(Version(account), expectedVersion);

			// Le impostazioni del gestionale valgono solo per lo staff: per un cliente restano come sono.
			var isStaff = account.Role.IsStaff;
			// Le sole maiuscole diverse non fanno un indirizzo nuovo: resta quello salvato.
			emailChanged = !string.Equals(email, account.Email, StringComparison.OrdinalIgnoreCase);
			// Il prefisso da solo no: a un cellulare salvato senza prefisso il gestionale manda quello predefinito.
			var phoneChanged = !string.Equals(phone, account.Phone, StringComparison.Ordinal);
			twoFactorChanged = isStaff && request.AccountTwoFactorEnabled != account.IsTwoFactorEnabled;

			// Con una sessione rubata non si devono poter mettere una propria email o un proprio cellulare (e poi prendersi
			// l'account con «Password dimenticata»), né togliere o accendere la verifica in due passaggi.
			if (emailChanged || phoneChanged || twoFactorChanged)
				await VerifyCurrentPasswordAsync(account, request.CurrentPassword, tx, ct);

			if (emailChanged)
			{
				await _accounts.LockEmailAsync(email, ct);
				if (await _accounts.EmailExistsAsync(email, account.Id, ct))
					throw DomainException.Conflict(IdentityErrors.EmailTaken);

				if (request.EmailCode is null)
				{
					var (required, code) = await StartEmailChangeAsync(account, email, now, ct);
					await tx.CommitAsync(ct);
					await SendEmailChangeCodeAsync(account, email, code, ct);
					await RecordAsync(IdentityAudit.EmailCodeRequested, account, ct);
					return new UpdateMeResult(null, null, required);
				}

				await ConfirmEmailCodeAsync(account, email, request.EmailCode, now, tx, ct);
			}

			previousEmail = account.Email;
			if (emailChanged)
			{
				await _resetLinks.ChangeEmailAsync(account, email, now, ct);
				// Il codice giusto prova che chi usa l'account riceve la posta al nuovo indirizzo.
				account.MarkEmailVerified(now);
			}
			account.UpdateProfile(Clean(request.FirstName), Clean(request.LastName), phoneCountryCode, phone);
			if (isStaff)
			{
				account.SetContactChannels(request.EmailIsContact, request.PhoneIsContact);
				account.SetNotificationSounds(ParseSounds(request.NotificationSounds!));
				account.SetMapPreferences(request.DateBarShown, request.FutureOccupationDateHidden);
				account.SetNewsSection(request.NewsSectionEnabled);
				account.SetTwoFactor(request.AccountTwoFactorEnabled);
			}

			if (emailChanged || twoFactorChanged)
				session = await KeepOnlyCurrentSessionAsync(account, currentRefreshToken, now, ct);

			await _uow.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}

		// Le caselle «come contatto» si salvano sull'account; l'evento resta per Notification (PROMEMORIA-85-5).
		if (account.Role.IsStaff && account.PropertyId is { } propertyId)
			await _events.PublishAsync(new StaffContactChannelsChanged(
				Guid.CreateVersion7(), now, account.PublicId, propertyId, account.EmailIsContact, account.PhoneIsContact), ct);

		if (emailChanged)
		{
			await RecordAsync(IdentityAudit.EmailChanged, account, ct);
			await NotifyAsync(TransactionalEmailKind.EmailChanged, previousEmail, account, now,
				new() { [EmailPlaceholders.NewEmailMasked] = Mask.Email(account.Email) ?? string.Empty });
		}
		if (twoFactorChanged)
		{
			await RecordAsync(account.IsTwoFactorEnabled ? IdentityAudit.TwoFactorEnabled : IdentityAudit.TwoFactorDisabled, account, ct);
			// Spenta da qualcun altro sarebbe il primo passo per entrare con la sola password: il titolare deve saperlo. Va
			// all'indirizzo di prima, l'unico di cui si è sicuri che sia suo.
			if (!account.IsTwoFactorEnabled)
				await NotifyAsync(TransactionalEmailKind.TwoFactorDisabled, previousEmail, account, now);
		}

		var me = await ToDtoAsync(account, ct);
		return new UpdateMeResult(me with { Session = session?.Response }, session, null);
	}

	public async Task<MeDto> UpdatePreferencesAsync(UpdatePreferencesRequest request, CancellationToken ct = default)
	{
		_preferencesValidator.EnsureValid(request);
		var account = await _current.GetAsync(ct);

		if (SupportedLanguages.TryParse(request.Language, out var language))
			account.SetLanguage(language);
		if (request.NotificationSounds is { } sounds)
			account.SetNotificationSounds(ParseSounds(sounds));
		if (request.NewsSectionEnabled is { } news)
			account.SetNewsSection(news);

		await _uow.SaveChangesAsync(ct);
		return await ToDtoAsync(account, ct);
	}

	/// <summary>Chiude tutte le sessioni e ne apre una nuova per questo dispositivo.</summary>
	public async Task<SessionResult> ChangePasswordAsync(ChangePasswordRequest request, string? currentRefreshToken, CancellationToken ct = default)
	{
		ForbidWhenImpersonated();
		_passwordValidator.EnsureValid(request);
		var account = await _current.GetAsync(ct);

		// Un account solo social non ha una password da confermare: la prima la imposta con «Password dimenticata»,
		// che prova il possesso della casella. Così una sessione rubata non basta a dare all'account una password.
		await VerifyCurrentPasswordAsync(account, request.CurrentPassword, null, ct);

		var persistent = currentRefreshToken is not null
			&& (await _tokens.FindByHashAsync(_generator.Hash(currentRefreshToken), ct))?.IsPersistent == true;

		var now = _clock.UtcNow;
		account.ChangePassword(_hasher.Hash(request.NewPassword), now);
		await _sessions.RevokeAllAsync(account, RefreshRevokeReason.PasswordChanged, ct);
		var session = _sessions.Open(account, persistent);
		await _uow.SaveChangesAsync(ct);

		await RecordAsync(IdentityAudit.PasswordChanged, account, ct);
		await NotifyAsync(TransactionalEmailKind.PasswordChanged, account.Email, account, now);
		return session;
	}

	public async Task<IReadOnlyList<SessionDto>> ListSessionsAsync(string? currentRefreshToken, CancellationToken ct = default)
	{
		var account = await _current.GetAsync(ct);
		var currentHash = currentRefreshToken is null ? null : _generator.Hash(currentRefreshToken);

		return (await _tokens.ListActiveByUserAsync(account.Id, _clock.UtcNow, ct))
			.OrderByDescending(t => t.IssuedAt)
			.Select(t => new SessionDto(t.FamilyId, t.IssuedAt, t.ExpiresAt, t.ClientUserAgent, t.ClientIp?.ToString(),
				t.IsPersistent, currentHash is not null && t.TokenHash == currentHash))
			.ToList();
	}

	public async Task RevokeSessionAsync(Guid sessionId, CancellationToken ct = default)
	{
		var account = await _current.GetAsync(ct);
		var tokens = (await _tokens.ListActiveByFamilyAsync(sessionId, ct)).Where(t => t.UserId == account.Id).ToList();
		if (tokens.Count == 0)
			throw DomainException.NotFound(CommonErrorCodes.NotFound);

		foreach (var token in tokens)
			token.Revoke(RefreshRevokeReason.Manual, _clock.UtcNow);
		// L'access token della sessione chiusa non si distingue dagli altri: si invalidano tutti e i dispositivi rimasti, che
		// hanno ancora il loro refresh, ne ottengono uno nuovo.
		account.RevokeAccessTokens(_clock.UtcNow);
		await _uow.SaveChangesAsync(ct);
		await RecordAsync(IdentityAudit.SessionRevoked, account, ct);
	}

	/// <summary>
	/// Chiusura dell'account del cliente: anonimizzato subito; le
	/// prenotazioni restano valide e la rubrica degli stabilimenti viene solo scollegata.
	/// </summary>
	public async Task DeleteAsync(DeleteAccountRequest request, CancellationToken ct = default)
	{
		ForbidWhenImpersonated();
		var account = await _current.GetAsync(ct);
		if (account.Role.Code != RoleCodes.Consumer)
			throw DomainException.Forbidden(CommonErrorCodes.Forbidden);

		await EnsureReauthenticatedAsync(account, request, ct);

		var now = _clock.UtcNow;
		await _sessions.RevokeAllAsync(account, RefreshRevokeReason.AccountDisabled, ct);

		var likes = await _likes.ListAllByUserAsync(account.Id, ct);
		foreach (var like in likes)
			_likes.Remove(like);
		foreach (var customer in await _customers.ListByUserAsync(account.Id, ct))
			customer.UnlinkUser();

		account.Anonymize();
		_accounts.Remove(account);
		await _uow.SaveChangesAsync(ct);

		await _events.PublishAsync(new AccountDeleted(Guid.CreateVersion7(), now, account.PublicId), ct);
		foreach (var like in likes)
			await _events.PublishAsync(new BathhouseLikeChanged(Guid.CreateVersion7(), now, like.BathhouseId, account.PublicId, false), ct);
		await RecordAsync(IdentityAudit.AccountDeleted, account, ct);
	}

	private async Task EnsureReauthenticatedAsync(Account account, DeleteAccountRequest request, CancellationToken ct)
	{
		if (account.PasswordHash is not null)
		{
			await VerifyCurrentPasswordAsync(account, request.Password, null, ct);
			return;
		}

		// Account solo social: conferma con un nuovo login presso il provider collegato.
		if (!Codes.TryParse<LoginMethod>(request.Provider, out var provider) || provider == LoginMethod.Normal
			|| string.IsNullOrEmpty(request.ProviderToken))
			throw DomainException.Unprocessable(IdentityErrors.ReauthenticationRequired);

		var identity = await _socialVerifier.VerifyAsync(provider, request.ProviderToken, ct);
		var linked = provider switch
		{
			LoginMethod.Google => account.GoogleId,
			LoginMethod.Facebook => account.FacebookId,
			LoginMethod.Apple => account.AppleSubject,
			_ => null,
		};
		if (identity is null || linked is null || identity.Subject != linked)
			throw DomainException.Unprocessable(IdentityErrors.ReauthenticationRequired);
	}

	/// <summary>
	/// Password attuale chiesta dall'area personale. Durante l'attesa imposta dagli errori la password non si verifica
	/// nemmeno, come al login: un tentativo rifiutato non dice nulla a chi prova. Una password giusta azzera il conto; una
	/// mancante non conta, perché non è un tentativo di indovinarla.
	/// </summary>
	/// <param name="tx">
	/// Transazione aperta dal chiamante, annullata prima di scrivere il registro: la voce, legata alla transazione, se ne
	/// andrebbe con il rollback.
	/// </param>
	private async Task VerifyCurrentPasswordAsync(Account account, string? password, IIdentityTransaction? tx, CancellationToken ct)
	{
		var key = ReauthThrottleKey(account.PublicId);
		var wait = await _throttle.GetRemainingBlockAsync([key], ct);
		if (wait > TimeSpan.Zero)
		{
			await RollbackAsync(tx);
			await RecordAsync(IdentityAudit.CurrentPasswordLocked, account, ct, AuditOutcome.Failed);
			throw AuthService.TooManyAttempts(IdentityErrors.TooManyAttempts, wait);
		}

		if (account.PasswordHash is not { } hash)
			throw DomainException.Unprocessable(IdentityErrors.ReauthenticationRequired);
		if (string.IsNullOrEmpty(password))
			throw DomainException.Unprocessable(IdentityErrors.CurrentPasswordIncorrect);

		if (_hasher.Verify(hash, password) == PasswordCheck.Failed)
		{
			await _throttle.RegisterFailureAsync(key, new ThrottlePolicy(
				_options.LoginFreeAttempts, TimeSpan.FromMinutes(_options.LoginWindowMinutes),
				TimeSpan.FromSeconds(_options.LoginDelayBaseSeconds), TimeSpan.FromSeconds(_options.LoginDelayMaxSeconds),
				SecurityEvents.AccountBlocked), ct);
			await RollbackAsync(tx);
			await RecordAsync(IdentityAudit.CurrentPasswordFailed, account, ct, AuditOutcome.Failed);
			throw DomainException.Unprocessable(IdentityErrors.CurrentPasswordIncorrect);
		}

		await _throttle.ResetAsync(key, ct);
	}

	/// <summary>
	/// Primo passo del cambio dell'email: un codice nuovo legato al nuovo indirizzo, quelli aperti non valgono più. Gli invii
	/// sono contati: il codice va a un indirizzo scelto da chi lo chiede, che non deve poterlo riempire di email.
	/// </summary>
	private async Task<(EmailCodeRequiredResponse Response, string Code)> StartEmailChangeAsync(
		Account account, string email, DateTime now, CancellationToken ct)
	{
		var key = EmailChangeThrottleKey(account.PublicId);
		var wait = await _throttle.GetRemainingBlockAsync([key], ct);
		if (wait > TimeSpan.Zero)
			throw AuthService.TooManyAttempts(IdentityErrors.TooManyAttempts, wait);
		var window = TimeSpan.FromMinutes(_options.EmailChangeWindowMinutes);
		// L'invio che supera il tetto non parte: il conteggio lo blocca già lui.
		wait = await _throttle.RegisterFailureAsync(key, new ThrottlePolicy(_options.EmailChangeMaxPerWindow, window, window, window, SecurityEvents.EmailFlood), ct);
		if (wait > TimeSpan.Zero)
			throw AuthService.TooManyAttempts(IdentityErrors.TooManyAttempts, wait);

		foreach (var open in await _challenges.ListOpenAsync(account.Id, AuthChallengePurpose.EmailChangeConfirmation, ct))
			open.Invalidate(AuthChallengeInvalidation.Superseded, now);

		var code = _generator.NewNumericCode(_options.OtpDigits);
		_challenges.Add(AuthChallenge.Create(
			account.Id, AuthChallengePurpose.EmailChangeConfirmation, AuthChallengeChannel.Email, _generator.Hash(code),
			email, _options.OtpMaxAttempts, now.AddMinutes(_options.OtpChallengeMinutes), _sessions.ClientIp));
		await _uow.SaveChangesAsync(ct);
		return (new EmailCodeRequiredResponse(true, _options.OtpChallengeMinutes * 60), code);
	}

	/// <summary>
	/// Senza il codice il cambio non ha senso: un invio fallito arriva a chi chiama, che può chiederne un altro. Il codice
	/// non va mai nel log.
	/// </summary>
	private Task SendEmailChangeCodeAsync(Account account, string email, string code, CancellationToken ct)
		=> _email.SendAsync(new TransactionalEmail(
			TransactionalEmailKind.EmailChangeCode, email, SupportedLanguages.Code(account.Language),
			new Dictionary<string, string>
			{
				[EmailPlaceholders.FirstName] = account.FirstName ?? string.Empty,
				[EmailPlaceholders.Code] = code,
				[EmailPlaceholders.Minutes] = _options.OtpChallengeMinutes.ToString(CultureInfo.InvariantCulture),
			}), ct);

	/// <summary>
	/// Secondo passo: vale solo l'ultimo codice aperto dell'account, mandato allo stesso indirizzo del corpo. Ogni errore
	/// conta un tentativo sul codice e si salva subito (con il commit della transazione del chiamante); finiti i tentativi il
	/// codice non vale più. 422 e non 401: il gestionale ripete le richieste che ricevono 401 e conterebbe due tentativi.
	/// </summary>
	private async Task ConfirmEmailCodeAsync(
		Account account, string email, string code, DateTime now, IIdentityTransaction tx, CancellationToken ct)
	{
		// La riga dell'account è bloccata: i secondi passi paralleli dello stesso account contano i tentativi uno dopo l'altro.
		var challenge = (await _challenges.ListOpenAsync(account.Id, AuthChallengePurpose.EmailChangeConfirmation, ct)).FirstOrDefault();
		if (challenge is not null && challenge.IsUsable(now)
			&& string.Equals(challenge.DeliveryTarget?.Trim(), email, StringComparison.OrdinalIgnoreCase)
			&& _generator.FixedTimeEquals(challenge.SecretHash, _generator.Hash(code)))
		{
			challenge.Consume(now);
			return;
		}

		if (challenge is not null && challenge.IsUsable(now))
		{
			challenge.RegisterFailedAttempt(now);
			await _uow.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		else
			await RollbackAsync(tx);
		await RecordAsync(IdentityAudit.EmailCodeFailed, account, ct, AuditOutcome.Failed);
		throw DomainException.Unprocessable(IdentityErrors.OtpInvalid);
	}

	/// <summary>
	/// Chiude le altre sessioni dell'account e tiene quella del cookie, ruotandone il refresh: gli access token già emessi
	/// cadono tutti (la revoca vale per l'account intero), quindi questo dispositivo ne riceve uno nuovo. Senza un refresh
	/// valido dell'account si chiudono tutte e se ne apre una nuova, come al cambio della password.
	/// </summary>
	private async Task<SessionResult> KeepOnlyCurrentSessionAsync(Account account, string? currentRefreshToken, DateTime now, CancellationToken ct)
	{
		var current = currentRefreshToken is null ? null : await _tokens.FindByHashAsync(_generator.Hash(currentRefreshToken), ct);
		if (current is null || current.UserId != account.Id || !current.IsActive(now))
		{
			await _sessions.RevokeAllAsync(account, RefreshRevokeReason.Manual, ct);
			return _sessions.Open(account, false);
		}

		foreach (var token in await _tokens.ListActiveByUserAsync(account.Id, now, ct))
			if (token.FamilyId != current.FamilyId)
				token.Revoke(RefreshRevokeReason.Manual, now);
		account.RevokeAccessTokens(now);
		return _sessions.Open(account, current.IsPersistent, current);
	}

	/// <summary>
	/// Avviso di sicurezza dopo un salvataggio già fatto: un errore di invio finisce nel log e non cambia la risposta. Parte
	/// anche se nel frattempo la richiesta è stata interrotta, perché il salvataggio c'è stato.
	/// </summary>
	private async Task NotifyAsync(
		TransactionalEmailKind kind, string toEmail, Account account, DateTime at, Dictionary<string, string>? values = null)
	{
		values ??= new Dictionary<string, string>();
		values[EmailPlaceholders.FirstName] = account.FirstName ?? string.Empty;
		values[EmailPlaceholders.ChangedAt] = ItalianTime.FromUtc(at).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);
		await _email.TrySendAsync(new TransactionalEmail(kind, toEmail, SupportedLanguages.Code(account.Language), values), CancellationToken.None);
	}

	private async Task<MeDto> ToDtoAsync(Account account, CancellationToken ct)
	{
		var twoFactor = false;
		SubscriptionSummaryDto? subscription = null;

		if (account.PropertyId is { } propertyId)
		{
			twoFactor = (await _security.GetAsync(propertyId, ct))?.IsTwoFactorEnabled ?? false;
			if (await _subscriptions.GetByPropertyAsync(propertyId, ct) is { } s)
				subscription = new SubscriptionSummaryDto(
					s.LicensePlan.Code, PlanLabel(s.LicensePlan), Codes.Of(s.Status), s.StartsAt, s.EndsAt, MonthsUntil(s.EndsAt));
		}

		// PROMEMORIA-85-1: controlli di licenza disattivati finché il systemadmin non inserisce gli abbonamenti.
		// Da riattivare al posto della riga sotto:
		// var allFeaturesUnlocked = subscription is { Status: "active", LicensePlanCode: not "basic" };
		var allFeaturesUnlocked = true;

		return new MeDto(
			account.PublicId, account.Email, account.IsEmailVerified, account.FirstName, account.LastName,
			PanelPhone.CountryCode(account), account.Phone, account.EmailIsContact, account.PhoneIsContact,
			SupportedLanguages.Code(account.Language),
			_files.Resolve(account.ProfilePictureOrigin, account.ProfilePicturePath),
			account.Role.Code, account.PropertyId, RolePermissions.For(account.Role.Code), account.HasPassword,
			Codes.Of(account.LoginMethod), account.EnabledNotificationSounds.Select(Codes.Of).ToList(),
			account.MapDateBarShown, account.MapFutureOccupationDateHidden,
			account.NewsSectionEnabled, account.IsResourceScopeRestricted, account.ResourceScopes,
			twoFactor, account.IsTwoFactorEnabled, subscription, allFeaturesUnlocked, _current.ImpersonatorUserId,
			Version(account));
	}

	/// <summary>Nome del piano nella lingua della richiesta, poi in quella di default, infine il codice.</summary>
	private string PlanLabel(LicensePlan plan)
	{
		string? Label(AppLanguage language)
		{
			var code = SupportedLanguages.Code(language);
			return plan.Translations.FirstOrDefault(t => string.Equals(t.Culture, code, StringComparison.OrdinalIgnoreCase)
				|| t.Culture.StartsWith(code + "-", StringComparison.OrdinalIgnoreCase))?.Label;
		}

		return Label(_language.Language) ?? Label(SupportedLanguages.Default) ?? plan.Code;
	}

	/// <summary>
	/// Versione del popup Account: hash dei soli dati che <c>PUT /me</c> scrive, come li legge il popup. Password, accessi,
	/// sessioni, lingua e ruolo non la cambiano; è un'altra da quella di Gestione utenti, che non contiene nome e cognome.
	/// </summary>
	private static string Version(Account account) => VersionTag.FromHash(new MeVersionData(
		account.Email, account.FirstName, account.LastName, PanelPhone.CountryCode(account), account.Phone,
		account.EmailIsContact, account.PhoneIsContact,
		account.EnabledNotificationSounds.Select(Codes.Of).Order(StringComparer.Ordinal).ToArray(),
		account.MapDateBarShown, account.MapFutureOccupationDateHidden, account.IsTwoFactorEnabled, account.NewsSectionEnabled));

	private sealed record MeVersionData(
		string Email, string? FirstName, string? LastName, string? PhoneCountryCode, string? Phone,
		bool EmailIsContact, bool PhoneIsContact, string[] NotificationSounds,
		bool DateBarShown, bool FutureOccupationDateHidden, bool AccountTwoFactorEnabled, bool NewsSectionEnabled);

	/// <summary>Codici già validati.</summary>
	private static IEnumerable<NotificationSoundScope> ParseSounds(IEnumerable<string> codes)
		=> codes.Select(s => { Codes.TryParse<NotificationSoundScope>(s, out var v); return v; });

	/// <summary>
	/// Chiude subito la transazione senza salvare (la chiusura successiva del chiamante non fa più niente): le voci del
	/// registro scritte dopo non dipendono più da lei.
	/// </summary>
	private static async Task RollbackAsync(IIdentityTransaction? tx)
	{
		if (tx is not null)
			await tx.DisposeAsync();
	}

	private void ForbidWhenImpersonated() => _current.ForbidWhenImpersonated();

	private Task RecordAsync(string action, Account account, CancellationToken ct, AuditOutcome outcome = AuditOutcome.Succeeded)
		=> _audit.RecordAsync(new AuditEntry(
			AuditCategory.Security, IdentityAudit.Module, action, outcome, PropertyId: account.PropertyId,
			TargetType: IdentityAudit.Targets.User, TargetId: account.PublicId, ActorNameSnapshot: account.FullName), ct);

	private int MonthsUntil(DateTime endsAt)
	{
		var now = _clock.UtcNow;
		if (endsAt <= now)
			return 0;
		var months = (endsAt.Year - now.Year) * 12 + endsAt.Month - now.Month;
		return endsAt.Day < now.Day ? Math.Max(months - 1, 0) : months;
	}

	private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
