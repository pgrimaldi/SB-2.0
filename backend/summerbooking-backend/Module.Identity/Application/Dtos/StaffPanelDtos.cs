using Module.Identity.Domain.Entities;

namespace Module.Identity.Application.Dtos;

/// <summary>Campi ordinabili della tabella di Gestione utenti; vuoto = ruolo, poi email.</summary>
public static class StaffSortFields
{
	public const string Email = "email";
	public const string Phone = "phone";
	public const string Role = "role";

	public static readonly string[] All = [Email, Phone, Role];
}

/// <summary>Prefisso come lo vuole il pannello: senza <c>+</c>, e null senza cellulare.</summary>
internal static class PanelPhone
{
	public static string? CountryCode(Account account)
		=> account.Phone is null ? null : account.PhoneCountryCode?.TrimStart('+');
}

/// <summary>Riga della tabella di Gestione utenti.</summary>
public sealed record StaffUserRowDto(Guid IdUser, string Email, string? PhoneCountryCode, string? Phone, string Role)
{
	public static StaffUserRowDto FromEntity(Account a) => new(a.PublicId, a.Email, PanelPhone.CountryCode(a), a.Phone, a.Role.Code);
}

/// <summary>Utente come lo mostrano i popup «Aggiungi» e «Modifica utente».</summary>
public sealed record PanelUserDto(
	Guid IdUser, string Email, bool EmailIsContact, string? PhoneCountryCode, string? Phone, bool PhoneIsContact, string Role)
{
	public static PanelUserDto FromEntity(Account a)
		=> new(a.PublicId, a.Email, a.EmailIsContact, PanelPhone.CountryCode(a), a.Phone, a.PhoneIsContact, a.Role.Code);
}

/// <summary>Lettura del popup «Modifica utente»: i dati e la versione da rimandare in <c>If-Match</c>.</summary>
public sealed record SelectedUserDto(
	Guid IdUser, string Email, bool EmailIsContact, string? PhoneCountryCode, string? Phone, bool PhoneIsContact, string Role, string Version);

/// <param name="PhoneCountryCode">Senza <c>+</c> (es. <c>39</c>); null senza cellulare.</param>
/// <param name="Phone">null, vuoto o di soli spazi = nessun cellulare.</param>
public sealed record CreatePanelUserRequest(
	string? Email, bool EmailIsContact, string? Password, string? PhoneCountryCode, string? Phone, bool PhoneIsContact, string? Role);

/// <param name="IdUser">Testo: un valore che non è un UUID vale come utente che non c'è (404).</param>
/// <param name="Password">null = resta quella salvata.</param>
/// <param name="Phone">null, vuoto o di soli spazi = toglie numero e prefisso.</param>
public sealed record UpdatePanelUserRequest(
	string? IdUser, string? Email, bool EmailIsContact, string? Password, string? PhoneCountryCode, string? Phone, bool PhoneIsContact, string? Role);
