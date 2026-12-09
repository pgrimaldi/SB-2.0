using FluentValidation;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Localization;

namespace BuildingBlocks.Application.Validation;

/// <summary>Regole di campo uguali in tutti i moduli.</summary>
public static class CommonRules
{
	public const int EmailMaxLength = 255;
	public const int PhoneMaxLength = 32;
	public const int PhonePrefixMaxLength = 8;

	/// <summary>Codice di una lingua gestita (<see cref="SupportedLanguages"/>); null ammesso.</summary>
	public static IRuleBuilderOptions<T, string?> LanguageCode<T>(this IRuleBuilder<T, string?> rule)
		=> rule.Must(l => l is null || SupportedLanguages.TryParse(l, out _)).WithErrorCode(ValidationErrorCodes.Invalid);

	/// <summary>
	/// Id delle operazioni in blocco: almeno uno, al massimo <see cref="BulkIdsRequest.MaxIds"/> diversi (i ripetuti
	/// contano una volta), nessuno vuoto.
	/// </summary>
	public static IRuleBuilderOptions<T, IReadOnlyList<Guid>?> BulkIds<T>(this IRuleBuilder<T, IReadOnlyList<Guid>?> rule)
		=> rule.NotEmpty()
			.Must(ids => ids!.Distinct().Count() <= BulkIdsRequest.MaxIds).WithErrorCode(ValidationErrorCodes.MaxItems)
			.WithState(_ => new Dictionary<string, object?> { ["max"] = BulkIdsRequest.MaxIds })
			.Must(ids => ids!.All(id => id != Guid.Empty)).WithErrorCode(ValidationErrorCodes.Invalid);

	public static IRuleBuilderOptions<T, string?> OptionalEmail<T>(this IRuleBuilder<T, string?> rule)
		=> rule.MaximumLength(EmailMaxLength).EmailAddress();

	public static IRuleBuilderOptions<T, string?> PhoneNumber<T>(this IRuleBuilder<T, string?> rule)
		=> rule.MaximumLength(PhoneMaxLength).Matches(@"^[0-9 ]*$").WithErrorCode(ValidationErrorCodes.Phone);

	public static IRuleBuilderOptions<T, string?> PhonePrefix<T>(this IRuleBuilder<T, string?> rule)
		=> rule.MaximumLength(PhonePrefixMaxLength).Matches(@"^\+?[0-9]{1,6}$").WithErrorCode(ValidationErrorCodes.PhonePrefix);
}
