using System.Text.Json.Serialization;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;
using Shared.Localization;
using Shared.Utils;

namespace Module.Identity.Application.Dtos;

/// <param name="PhoneCountryCode">Senza <c>+</c> (es. <c>39</c>); null senza cellulare.</param>
/// <param name="EmailIsContact">Casella «Abilita» dell'email, la stessa di Gestione utenti.</param>
/// <param name="PhoneIsContact">Casella «Abilita» del cellulare, la stessa di Gestione utenti.</param>
/// <param name="TwoFactorEnabled">Verifica in due passaggi imposta dallo stabilimento a tutti i suoi utenti.</param>
/// <param name="AccountTwoFactorEnabled">Verifica in due passaggi scelta dall'utente per il suo account.</param>
/// <param name="AllFeaturesUnlocked">
/// True finché i controlli di licenza sono disattivati (PROMEMORIA-85-1).
/// </param>
/// <param name="Version">
/// Versione dei soli dati che <c>PUT /me</c> scrive, da rimandare in <c>If-Match</c>; distinta da quella di Gestione utenti.
/// </param>
/// <param name="Session">
/// Solo nella risposta di <c>PUT /me</c> che ha chiuso le altre sessioni (cambio dell'email o della verifica in due
/// passaggi): il nuovo access token di questo dispositivo, perché quelli emessi prima non valgono più.
/// </param>
public sealed record MeDto(
	Guid Id,
	string Email,
	bool EmailVerified,
	string? FirstName,
	string? LastName,
	string? PhoneCountryCode,
	string? Phone,
	bool EmailIsContact,
	bool PhoneIsContact,
	string Language,
	string? ProfilePictureUrl,
	string Role,
	Guid? PropertyId,
	IReadOnlyCollection<string> Permissions,
	bool HasPassword,
	string LoginMethod,
	IReadOnlyList<string> NotificationSounds,
	bool DateBarShown,
	bool FutureOccupationDateHidden,
	bool NewsSectionEnabled,
	bool IsResourceScopeRestricted,
	IReadOnlyList<string> ResourceScopes,
	bool TwoFactorEnabled,
	bool AccountTwoFactorEnabled,
	SubscriptionSummaryDto? Subscription,
	bool AllFeaturesUnlocked,
	Guid? ImpersonatedBy,
	string Version,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] AuthSessionResponse? Session = null);

/// <param name="LicensePlanLabel">
/// Nome del piano nella lingua della richiesta; senza quella traduzione quello della lingua di default, poi il codice.
/// </param>
public sealed record SubscriptionSummaryDto(
	string LicensePlanCode, string LicensePlanLabel, string Status, DateTime StartsAt, DateTime EndsAt, int MonthsToExpiry);

/// <summary>
/// Popup Account: tutti i dati tranne la password, sempre interi. Per gli account dei clienti le caselle «Abilita», i suoni,
/// la mappa, le novità e la verifica in due passaggi non si salvano: sono impostazioni del gestionale.
/// </summary>
/// <param name="PhoneCountryCode">Con o senza <c>+</c>; si salva sempre con il <c>+</c>.</param>
/// <param name="CurrentPassword">
/// Serve solo quando cambiano l'email, il cellulare o la verifica in due passaggi dell'account; altrimenti non si guarda.
/// </param>
/// <param name="EmailCode">
/// Solo quando cambia l'email: null al primo passo (parte il codice al nuovo indirizzo), il codice ricevuto al secondo.
/// </param>
public sealed record UpdateMeRequest(
	string? Email,
	string? FirstName,
	string? LastName,
	string? PhoneCountryCode,
	string? Phone,
	bool EmailIsContact,
	bool PhoneIsContact,
	IReadOnlyList<string>? NotificationSounds,
	bool DateBarShown,
	bool FutureOccupationDateHidden,
	bool AccountTwoFactorEnabled,
	bool NewsSectionEnabled,
	string? CurrentPassword,
	string? EmailCode);

/// <summary>Primo passo del cambio dell'email: niente salvato, il codice è partito verso il nuovo indirizzo.</summary>
/// <param name="ExpiresIn">Secondi di validità del codice.</param>
public sealed record EmailCodeRequiredResponse(bool EmailCodeRequired, int ExpiresIn);

/// <summary>
/// Esito di <c>PUT /me</c>: i dati salvati (con la sessione nuova, se le altre sono state chiuse) oppure la richiesta del
/// codice mandato al nuovo indirizzo.
/// </summary>
public sealed record UpdateMeResult(MeDto? Me, SessionResult? Session, EmailCodeRequiredResponse? EmailCodeRequired);

/// <param name="CurrentPassword">
/// Obbligatoria. Un account senza password (solo accesso social) non la imposta da qui ma con «Password dimenticata».
/// </param>
public sealed record ChangePasswordRequest(string? CurrentPassword, string NewPassword);

/// <summary>Campi null = invariati.</summary>
public sealed record UpdatePreferencesRequest(string? Language, IReadOnlyList<string>? NotificationSounds, bool? NewsSectionEnabled);

/// <summary>Conferma con la password, oppure con un nuovo login presso il provider per gli account solo social.</summary>
public sealed record DeleteAccountRequest(string? Password, string? Provider, string? ProviderToken);

public sealed record SessionDto(Guid Id, DateTime LastActivityAt, DateTime ExpiresAt, string? UserAgent, string? Ip, bool IsPersistent, bool IsCurrent);

public sealed record LikedBathhouseDto(Guid BathhouseId, DateTime LikedAt)
{
	public static LikedBathhouseDto FromEntity(BathhouseLike like) => new(like.BathhouseId, like.LikedAt);
}

public sealed record StaffUserDto(
	Guid Id,
	string Email,
	string? FirstName,
	string? LastName,
	string? PhoneCountryCode,
	string? Phone,
	string Role,
	string Language,
	bool IsResourceScopeRestricted,
	IReadOnlyList<string> ResourceScopes,
	DateTime? LastLoginAt,
	DateTime CreatedAt)
{
	public static StaffUserDto FromEntity(Account a) => new(
		a.PublicId, a.Email, a.FirstName, a.LastName, a.PhoneCountryCode, a.Phone,
		a.Role.Code, SupportedLanguages.Code(a.Language), a.IsResourceScopeRestricted, a.ResourceScopes,
		a.LastLoginAt, a.CreatedAt);
}

public sealed record CreateStaffUserRequest(
	string Email,
	string Password,
	string? FirstName,
	string? LastName,
	string? PhoneCountryCode,
	string? Phone,
	string Role,
	string? Language,
	bool EmailIsContact,
	bool PhoneIsContact,
	bool IsResourceScopeRestricted,
	IReadOnlyList<string>? ResourceScopes);

/// <summary>Campi null = invariati; stringa vuota = cancella il valore.</summary>
public sealed record UpdateStaffUserRequest(
	string? Email,
	string? Password,
	string? FirstName,
	string? LastName,
	string? PhoneCountryCode,
	string? Phone,
	string? Role,
	string? Language,
	bool? EmailIsContact,
	bool? PhoneIsContact,
	bool? IsResourceScopeRestricted,
	IReadOnlyList<string>? ResourceScopes);

public sealed record RoleDto(string Code);

public sealed record SecuritySettingsDto(bool TwoFactorEnabled, string Channel)
{
	public static SecuritySettingsDto FromEntity(PropertySecuritySettings? s)
		=> new(s?.IsTwoFactorEnabled ?? false, Codes.Of(s?.TwoFactorChannel ?? SecondFactorChannel.Email));
}

public sealed record UpdateSecuritySettingsRequest(bool TwoFactorEnabled);
