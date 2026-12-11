using System.Globalization;
using BuildingBlocks.Application.Validation;
using FluentValidation;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Utils;

namespace Module.Catalog.Application.Validators;

public sealed class SavePropertyInfoRequestValidator : AbstractValidator<SavePropertyInfoRequest>
{
	public const string SlugPattern = "^[a-z0-9]+(-[a-z0-9]+)*$";

	public SavePropertyInfoRequestValidator()
	{
		RuleFor(x => x.Name).NotEmpty().MaximumLength(255);
		RuleFor(x => x.Slug).MaximumLength(100).Matches(SlugPattern).When(x => x.Slug is not null);
		RuleFor(x => x.Description).MaximumLength(20_000);
		RuleFor(x => x.Regulation).MaximumLength(20_000);
		RuleFor(x => x.Address).MaximumLength(255);
		RuleFor(x => x.City).MaximumLength(255);
		RuleFor(x => x.Cap).MaximumLength(16);
		RuleFor(x => x.Province).MaximumLength(255);
		RuleFor(x => x.Region).MaximumLength(255);
		RuleFor(x => x.CountryCode).Length(2).When(x => x.CountryCode is not null);
		RuleFor(x => x.Latitude).InclusiveBetween(-90m, 90m).When(x => x.Latitude is not null);
		RuleFor(x => x.Longitude).InclusiveBetween(-180m, 180m).When(x => x.Longitude is not null);
		RuleFor(x => x.Longitude).NotNull().When(x => x.Latitude is not null);
		RuleFor(x => x.Latitude).NotNull().When(x => x.Longitude is not null);
		RuleFor(x => x.Phone).PhoneNumber();
		RuleFor(x => x.Whatsapp).PhoneNumber();
		RuleFor(x => x.Email).OptionalEmail().When(x => !string.IsNullOrEmpty(x.Email));
		RuleFor(x => x.Website).MaximumLength(255).Must(BeWebAddress).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.Website));
		RuleFor(x => x.Facebook).MaximumLength(255).Must(BeWebAddress).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.Facebook));
		RuleFor(x => x.Instagram).MaximumLength(255).Must(BeWebAddress).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.Instagram));
		RuleFor(x => x.VirtualTourUrl).MaximumLength(500).Must(BeHttpUrl).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.VirtualTourUrl));
		RuleFor(x => x.OpenHoursTo).GreaterThan(x => x.OpenHoursFrom!.Value).When(x => x.OpenHoursFrom is not null && x.OpenHoursTo is not null);
		RuleFor(x => x.CancellationNoticeHours).Null().When(x => !x.IsFreeCancellation);
		RuleFor(x => x.CancellationNoticeHours).Must(h => CancellationWindows.Contains(h!.Value)).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => x.CancellationNoticeHours is not null);
		RuleFor(x => x.CancellationPenalties).Must(p => p is null || p.Count == 0).When(x => !x.IsFreeCancellation).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.CancellationPenalties).Must(p => p is null || (p.Count <= 2 && p.Select(i => i.NoticeHours).Distinct().Count() == p.Count))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.CancellationPenalties).ChildRules(p =>
		{
			p.RuleFor(i => i.NoticeHours).Must(h => CancellationWindows.Contains(h)).WithErrorCode(ValidationErrorCodes.Invalid);
			p.RuleFor(i => i.Percent).InclusiveBetween((short)1, (short)100);
		});
		RuleFor(x => x).Must(x => (x.CancellationPenalties ?? []).All(p => x.CancellationNoticeHours is null || p.NoticeHours > x.CancellationNoticeHours))
			.WithErrorCode(ValidationErrorCodes.Invalid).OverridePropertyName("cancellationPenalties");
		RuleFor(x => x.PetsPolicy).Must(c => Codes.TryParse<PetsPolicy>(c, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
	}

	/// <summary>Tempi di cancellazione ammessi (elenco chiuso): 3, 12, 24, 48, 72 ore e una settimana.</summary>
	public static readonly IReadOnlySet<short> CancellationWindows = new HashSet<short> { 3, 12, 24, 48, 72, 168 };

	/// <summary>
	/// Solo indirizzi assoluti http o https: i link finiscono in pagine pubbliche e nel gestionale, e uno schema come
	/// <c>javascript:</c> o <c>data:</c> eseguirebbe codice nel browser di chi ci clicca.
	/// </summary>
	public static bool BeHttpUrl(string? url)
		=> Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https";

	/// <summary>
	/// Sito e pagine social: come <see cref="BeHttpUrl"/>, ma si accetta anche l'indirizzo scritto senza schema
	/// («www.sito.it», «facebook.com/pagina»), che si salva con https davanti (<see cref="NormalizeWebAddress"/>).
	/// Uno schema diverso da http/https resta rifiutato.
	/// </summary>
	public static bool BeWebAddress(string? url) => BeHttpUrl(NormalizeWebAddress(url));

	/// <summary>Indirizzo senza schema → con https davanti; gli altri restano come sono (e la validazione li giudica).</summary>
	public static string? NormalizeWebAddress(string? url)
	{
		var value = url?.Trim();
		if (string.IsNullOrEmpty(value) || value.Contains(':'))
			return value;
		return "https://" + value.TrimStart('/');
	}
}

public sealed class SaveBathhouseGeneralRequestValidator : AbstractValidator<SaveBathhouseGeneralRequest>
{
	public const string TimeFormat = "HH:mm";

	public SaveBathhouseGeneralRequestValidator()
	{
		RuleFor(x => x.BathhouseName).NotEmpty().MaximumLength(255);
		RuleFor(x => x.Address).MaximumLength(255);
		RuleFor(x => x.City).MaximumLength(255);
		RuleFor(x => x.Province).MaximumLength(255);
		RuleFor(x => x.Region).MaximumLength(255);
		RuleFor(x => x.PostalCode).MaximumLength(16);
		RuleFor(x => x.Phone).PhoneNumber();
		RuleFor(x => x.Whatsapp).PhoneNumber();
		RuleFor(x => x.Email).OptionalEmail().When(x => !string.IsNullOrEmpty(x.Email));
		RuleFor(x => x.Website).MaximumLength(255).Must(SavePropertyInfoRequestValidator.BeWebAddress).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.Website));
		RuleFor(x => x.Facebook).MaximumLength(255).Must(SavePropertyInfoRequestValidator.BeWebAddress).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.Facebook));
		RuleFor(x => x.Instagram).MaximumLength(255).Must(SavePropertyInfoRequestValidator.BeWebAddress).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.Instagram));
		RuleFor(x => x.Description).MaximumLength(20_000);
		RuleFor(x => x.Regulation).MaximumLength(20_000);
		RuleFor(x => x.Country).Length(2).When(x => x.Country is not null);
		RuleFor(x => x.OpeningTime).Must(t => Time(t) is not null).WithErrorCode(ValidationErrorCodes.Invalid).When(x => x.OpeningTime is not null);
		RuleFor(x => x.ClosingTime).Must(t => Time(t) is not null).WithErrorCode(ValidationErrorCodes.Invalid).When(x => x.ClosingTime is not null);
		RuleFor(x => x.ClosingTime).Must((x, closing) => Time(closing) > Time(x.OpeningTime)).WithErrorCode(ValidationErrorCodes.OutOfRange)
			.When(x => Time(x.OpeningTime) is not null && Time(x.ClosingTime) is not null);
		RuleFor(x => x.IsFreeCancellation).NotNull();
		RuleFor(x => x.CancellationNoticeHours).Null().WithErrorCode(ValidationErrorCodes.Invalid).When(x => x.IsFreeCancellation == false);
		RuleFor(x => x.CancellationNoticeHours).Must(h => SavePropertyInfoRequestValidator.CancellationWindows.Contains(h!.Value))
			.WithErrorCode(ValidationErrorCodes.Invalid).When(x => x.CancellationNoticeHours is not null);
		RuleFor(x => x.PetPolicy).Must(p => Codes.TryParse<PetsPolicy>(p, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
	}

	/// <summary>Orario <c>HH:mm</c> da 00:00 a 23:59, oppure null.</summary>
	public static TimeOnly? Time(string? value)
		=> TimeOnly.TryParseExact(value, TimeFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time) ? time : null;
}

public sealed class SaveBathhouseServicesRequestValidator : AbstractValidator<SaveBathhouseServicesRequest>
{
	public const int MaxServices = 200;

	public SaveBathhouseServicesRequestValidator()
	{
		RuleFor(x => x.Services).NotNull()
			.Must(s => s!.Count <= MaxServices
				&& s.Where(i => i?.IdService is not null).GroupBy(i => i!.IdService).All(g => g.Count() == 1))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Services).Where(i => i is not null).ChildRules(i => i.RuleFor(e => e!.IsSelected).NotNull());
	}
}

public sealed class SaveBathhouseMediaRequestValidator : AbstractValidator<SaveBathhouseMediaRequest>
{
	public SaveBathhouseMediaRequestValidator()
	{
		RuleFor(x => x.VirtualTourUrl).MaximumLength(500).Must(SavePropertyInfoRequestValidator.BeHttpUrl).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => !string.IsNullOrEmpty(x.VirtualTourUrl));
		RuleFor(x => x.Latitude).InclusiveBetween(-90m, 90m).When(x => x.Latitude is not null);
		RuleFor(x => x.Longitude).InclusiveBetween(-180m, 180m).When(x => x.Longitude is not null);
		RuleFor(x => x.Longitude).NotNull().When(x => x.Latitude is not null);
		RuleFor(x => x.Latitude).NotNull().When(x => x.Longitude is not null);
	}
}

public sealed class SetAmenitiesRequestValidator : AbstractValidator<SetAmenitiesRequest>
{
	public SetAmenitiesRequestValidator()
	{
		RuleFor(x => x.Codes).NotNull().Must(c => c.Count <= 200).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Codes).NotEmpty().MaximumLength(60);
	}
}

public sealed class ReorderPhotosRequestValidator : AbstractValidator<ReorderPhotosRequest>
{
	public ReorderPhotosRequestValidator()
	{
		RuleFor(x => x.Ids).NotEmpty().Must(i => i.Distinct().Count() == i.Count).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class RegisterPropertyRequestValidator : AbstractValidator<RegisterPropertyRequest>
{
	public RegisterPropertyRequestValidator()
	{
		RuleFor(x => x.Name).NotEmpty().MaximumLength(255);
		RuleFor(x => x.City).NotEmpty().MaximumLength(255);
		RuleFor(x => x.ContactFullName).NotEmpty().MaximumLength(255);
		RuleFor(x => x.Email).NotEmpty().OptionalEmail();
		RuleFor(x => x.PhoneCountryCode).NotEmpty().PhonePrefix();
		RuleFor(x => x.Phone).NotEmpty().PhoneNumber();
	}
}
