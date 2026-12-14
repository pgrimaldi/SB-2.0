using BuildingBlocks.Application.Validation;
using FluentValidation;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Localization;
using Shared.Utils;

namespace Module.Catalog.Application.Validators;

/// <summary>Regole della tab Listino, comuni a pacchetti e articoli aggiuntivi.</summary>
internal static class PricingPanelRules
{
	public const decimal MaxPrice = SavePriceListRequestValidator.MaxPrice;
	public const int MaxHolidays = 100;

	/// <summary>Metodi di calcolo che il pannello conosce.</summary>
	public static readonly IReadOnlySet<string> CalculationMethods = new HashSet<string> { "proportional", "daily", "logarithmic", "daily_with_weekend" };

	public static bool Price(decimal? value) => value is null or >= 0 and <= MaxPrice;

	public static decimal?[] Prices(PanelPeriodPriceDto p) =>
	[
		p.HalfDayPrice, p.DailyPrice, p.WeekendPrice, p.HalfDayWeekendPrice, p.HalfDaySevenDaysPrice, p.SevenDaysPrice,
		p.HalfDayFourteenDaysPrice, p.FourteenDaysPrice, p.HalfDayMonthlyPrice, p.MonthlyPrice,
	];

	public static bool SectorPrices(IReadOnlyList<PanelSectorPriceDto?>? rows)
		=> rows is null || rows.All(r => r is { IdSector: not null } && Price(r.SeasonalPrice) && Price(r.SeasonalHalfDayPrice))
			&& rows.Select(r => r!.IdSector).Distinct().Count() == rows.Count;

	public static void Validate<T>(AbstractValidator<T> v) where T : IPanelPricing
	{
		v.RuleFor(x => x.VatRate).Must(r => r is null or > 0 and < 100).WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.CalculationMethod).Must(m => m is null || CalculationMethods.Contains(m)).WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.MonthlySetting).Must(m => m is null || Codes.TryParse<MonthlySetting>(m, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.WeekendSetting).Must(m => m is null || Codes.TryParse<WeekendSetting>(m, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.SectorPrices).Must(SectorPrices).WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.PeriodPrices).Must(rows => rows is null || rows.All(r => r is not null && Prices(r).All(Price))
				&& rows.Select(r => (r!.IdSector, r.IdPeriod)).Distinct().Count() == rows.Count)
			.WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.PublicHolidayDates).Must(d => d is null || d.Count <= MaxHolidays && d.Select(Day).Distinct().Count() == d.Count)
			.WithErrorCode(ValidationErrorCodes.Invalid);
		v.RuleFor(x => x.IntermediatePrices).Must(rows => rows is null || rows.All(r => r is { IdPeriod: not null, IsFirstRow: not null, Price: not null }
				&& r.DayQuantity is >= 1 and <= PriceListStayPrice.MaxStayDays && r.IdPeriod is >= short.MinValue and <= short.MaxValue && Price(r.Price))
				&& rows.Select(r => (r!.IdPeriod, r.IsFirstRow, r.DayQuantity)).Distinct().Count() == rows.Count)
			.WithErrorCode(ValidationErrorCodes.Invalid);
	}

	/// <summary>Il giorno UTC di una data del pannello.</summary>
	public static DateOnly Day(DateTime value) => DateOnly.FromDateTime(value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : value);
}

public sealed class SavePackageRequestValidator : AbstractValidator<SavePackageRequest>
{
	public SavePackageRequestValidator()
	{
		RuleFor(x => x).Custom((x, ctx) => Translations(x.DefaultLanguage, x.Translations, ctx));
		RuleFor(x => x.MaxPeopleQuantity).InclusiveBetween(1, 100).When(x => x.MaxPeopleQuantity is not null);
		RuleFor(x => x.MaxAdditionalItemQuantity).InclusiveBetween(0, 100).When(x => x.MaxAdditionalItemQuantity is not null);
		RuleFor(x => x.Items).Must(i => i is null || i.Count <= 50 && i.All(x => x is { IdInventoryItem: not null, Quantity: > 0 and <= 100 })
				&& i.Select(x => x!.IdInventoryItem).Distinct().Count() == i.Count)
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.IncludedServices).MaximumLength(PriceList.IncludedServicesMaxLength);
		RuleFor(x => x.IdSectors).Must(s => s is null || s.All(id => id != Guid.Empty)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.IdSectorAreas).Must(s => s is null || s.All(id => id != Guid.Empty)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ReducedSeasonalPrices).Must(r => r is null || r.All(i => i is not null && PricingPanelRules.SectorPrices(i.SectorPrices)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.ReducedSeasonalPrices).Where(r => r is not null).ChildRules(r =>
		{
			r.RuleFor(i => i!.ReducedSeasonalPriceName).Must(n => !string.IsNullOrWhiteSpace(n)).WithErrorCode(ValidationErrorCodes.Required)
				.Must(n => n!.Trim().Length <= ReducedSeason.NameMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength)
				.WithState(_ => new Dictionary<string, object?> { ["max"] = ReducedSeason.NameMaxLength });
			r.RuleFor(i => i!.StartsOn).Must((i, s) => s is not null && i!.EndsOn is not null).WithErrorCode(ValidationErrorCodes.Required);
			r.RuleFor(i => i!.EndsOn).Must((i, e) => PricingPanelRules.Day(e!.Value) >= PricingPanelRules.Day(i!.StartsOn!.Value))
				.WithErrorCode(ValidationErrorCodes.EndBeforeStart).When(i => i!.StartsOn is not null && i.EndsOn is not null);
		});
		PricingPanelRules.Validate(this);
	}

	private static void Translations(string? defaultLanguage, IReadOnlyList<PackageTranslationDto?>? items, ValidationContext<SavePackageRequest> ctx)
	{
		if (string.IsNullOrEmpty(defaultLanguage))
			PanelRules.Fail(ctx, "defaultLanguage", ValidationErrorCodes.Required);
		else if (!SupportedLanguages.TryParse(defaultLanguage, out _))
			PanelRules.Fail(ctx, "defaultLanguage", ValidationErrorCodes.Invalid);
		var list = items ?? [];
		if (list.Any(t => t is null || !SupportedLanguages.TryParse(t.Language, out _))
			|| list.Select(t => SupportedLanguages.ParseOrDefault(t!.Language)).Distinct().Count() != list.Count)
		{
			PanelRules.Fail(ctx, "translations", ValidationErrorCodes.Invalid);
			return;
		}
		AppLanguage? main = SupportedLanguages.TryParse(defaultLanguage, out var language) ? language : null;
		var found = false;
		for (var i = 0; i < list.Count; i++)
		{
			var t = list[i]!;
			SupportedLanguages.TryParse(t.Language, out var l);
			if (l == main)
			{
				found = true;
				if (string.IsNullOrWhiteSpace(t.PackageName))
					PanelRules.Fail(ctx, $"translations[{i}].packageName", ValidationErrorCodes.Required);
			}
			if ((t.PackageName?.Trim().Length ?? 0) > PriceList.NameMaxLength)
				PanelRules.Fail(ctx, $"translations[{i}].packageName", ValidationErrorCodes.MaxLength, PanelRules.Max(PriceList.NameMaxLength));
		}
		if (main is not null && !found)
			PanelRules.Fail(ctx, "translations", ValidationErrorCodes.Required);
	}
}

public sealed class SaveAdditionalItemRequestValidator : AbstractValidator<SaveAdditionalItemRequest>
{
	public SaveAdditionalItemRequestValidator()
	{
		RuleFor(x => x.IdArticle).NotNull().WithErrorCode(ValidationErrorCodes.Required);
		RuleFor(x => x.IdPackages).Must(p => p is null || p.All(id => id != Guid.Empty) && p.Distinct().Count() == p.Count)
			.WithErrorCode(ValidationErrorCodes.Invalid);
		PricingPanelRules.Validate(this);
	}
}

public sealed class PackageTableQueryValidator : TableQueryValidator
{
	public PackageTableQueryValidator() : base(PriceListTableFields.Packages, []) { }
}

public sealed class AdditionalItemTableQueryValidator : TableQueryValidator
{
	public AdditionalItemTableQueryValidator() : base(PriceListTableFields.AdditionalItems, []) { }
}

public sealed class PackageIdsRequestValidator : AbstractValidator<PackageIdsRequest>
{
	public PackageIdsRequestValidator() => RuleFor(x => x.IdPackages).BulkIds();
}

public sealed class AdditionalItemIdsRequestValidator : AbstractValidator<AdditionalItemIdsRequest>
{
	public AdditionalItemIdsRequestValidator() => RuleFor(x => x.IdAdditionalItems).BulkIds();
}
