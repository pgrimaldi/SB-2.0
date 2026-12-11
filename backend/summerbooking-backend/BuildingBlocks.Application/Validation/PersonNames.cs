using System.Text.RegularExpressions;
using FluentValidation;
using Shared.Contracts.Errors;

namespace BuildingBlocks.Application.Validation;

/// <summary>
/// Controllo dei nomi delle persone. Il nome finisce nelle email ufficiali («Ciao …»): con un indirizzo web dentro
/// chiunque potrebbe registrarsi con l'email di un altro e fargli arrivare un link a nome nostro.
/// </summary>
public static class PersonNames
{
	public const int MaxLength = 100;

	private static readonly Regex WebAddress = new(
		@"://|\bwww\.|\b[a-z][a-z0-9+.\-]*:/|\b[\p{L}\p{N}\-]+\.(com|net|org|info|biz|io|it|eu|ly|me|co|xyz|top|ru|cn|app|link|click|site|online|shop)\b|@",
		RegexOptions.IgnoreCase | RegexOptions.CultureInvariant,
		TimeSpan.FromMilliseconds(100));

	public static bool IsSafe(string? value)
	{
		if (string.IsNullOrEmpty(value))
			return true;
		foreach (var c in value)
			if (char.IsControl(c) || c is '\u2028' or '\u2029' or '<' or '>')
				return false;
		return !WebAddress.IsMatch(value);
	}

	/// <summary>Il nome se è accettabile, altrimenti null (per i nomi che arrivano dai provider social).</summary>
	public static string? SafeOrNull(string? value) => IsSafe(value) && value is not { Length: > MaxLength } ? value : null;
}

public static class PersonNameRules
{
	/// <summary>Nome o cognome di una persona: lunghezza massima, niente indirizzi web né caratteri di controllo.</summary>
	public static IRuleBuilderOptions<T, string?> PersonName<T>(this IRuleBuilder<T, string?> rule, int maxLength = PersonNames.MaxLength)
		=> rule
			.MaximumLength(maxLength)
			.Must(PersonNames.IsSafe).WithErrorCode(ValidationErrorCodes.PersonNameInvalid);
}
