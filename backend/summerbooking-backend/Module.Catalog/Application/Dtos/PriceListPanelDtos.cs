namespace Module.Catalog.Application.Dtos;

/// <summary>Campi ordinabili delle tabelle di Impostazioni › Listino.</summary>
public static class PriceListTableFields
{
	public const string PackageName = "packageName";
	public const string AdditionalItemName = "additionalItemName";

	public static readonly string[] Packages = [PackageName];
	public static readonly string[] AdditionalItems = [AdditionalItemName];
}

public sealed record PackageRowDto(Guid IdPackage, string PackageName);

public sealed record AdditionalItemRowDto(Guid IdAdditionalItem, string AdditionalItemName);

public sealed record PackageIdsRequest(IReadOnlyList<Guid>? IdPackages);

public sealed record AdditionalItemIdsRequest(IReadOnlyList<Guid>? IdAdditionalItems);

/// <summary>Nome di un pacchetto in una lingua.</summary>
public sealed record PackageTranslationDto(string? Language, string? PackageName);

public sealed record PackageItemDto(Guid? IdInventoryItem, int? Quantity);

/// <summary>Prezzo stagionale e stagionale di mezza giornata di una fila.</summary>
public sealed record PanelSectorPriceDto(Guid? IdSector, decimal? SeasonalHalfDayPrice, decimal? SeasonalPrice);

/// <summary>Prezzi di una fila in un periodo. <paramref name="IdSector"/> null = tutte le file; <paramref name="IdPeriod"/> la <c>key</c> del periodo.</summary>
public sealed record PanelPeriodPriceDto(
	Guid? IdSector, int? IdPeriod, decimal? HalfDayPrice, decimal? DailyPrice, decimal? WeekendPrice, decimal? HalfDayWeekendPrice,
	decimal? HalfDaySevenDaysPrice, decimal? SevenDaysPrice, decimal? HalfDayFourteenDaysPrice, decimal? FourteenDaysPrice,
	decimal? HalfDayMonthlyPrice, decimal? MonthlyPrice);

/// <summary>Prezzo stagionale ridotto del pacchetto: periodo, nome e prezzi per fila.</summary>
public sealed record ReducedSeasonalPriceDto(
	DateTime? StartsOn, DateTime? EndsOn, string? ReducedSeasonalPriceName, IReadOnlyList<PanelSectorPriceDto?>? SectorPrices);

/// <summary>Prezzo per numero di giorni: «Fila 1» (<paramref name="IsFirstRow"/>) o «Altre file».</summary>
public sealed record IntermediatePriceDto(int? IdPeriod, bool? IsFirstRow, int? DayQuantity, decimal? Price);

/// <summary>Pannelli «Aggiungi» e «Modifica pacchetto»: sempre tutto il pacchetto.</summary>
/// <param name="IdPackage">Solo nella modifica.</param>
/// <param name="DefaultLanguage">Lingua principale: il nome è obbligatorio in questa lingua.</param>
/// <param name="IdFirstSector">La fila usata come «Fila 1» (la prima di <c>sector-combobox</c>).</param>
/// <param name="CalculationMethod">proportional, daily, logarithmic, daily_with_weekend.</param>
/// <param name="MonthlySetting">effective_month_duration, actual_month_duration, fixed30_days.</param>
/// <param name="WeekendSetting">saturday_sunday, sunday_only.</param>
public sealed record SavePackageRequest(
	string? IdPackage = null, string? DefaultLanguage = null, IReadOnlyList<PackageTranslationDto?>? Translations = null,
	int? MaxAdditionalItemQuantity = null, int? MaxPeopleQuantity = null, IReadOnlyList<PackageItemDto?>? Items = null, string? IncludedServices = null,
	IReadOnlyList<Guid>? IdSectorAreas = null, bool? IsSectorRestricted = null, IReadOnlyList<Guid>? IdSectors = null, bool? IsDefault = null,
	bool? IsDefaultOnline = null, bool? IsOnlineEnabled = null, bool? IsOnlineOnly = null, IReadOnlyList<ReducedSeasonalPriceDto?>? ReducedSeasonalPrices = null,
	IReadOnlyList<PanelSectorPriceDto?>? SectorPrices = null, IReadOnlyList<PanelPeriodPriceDto?>? PeriodPrices = null, decimal? VatRate = null,
	string? CalculationMethod = null, bool? IsCumulative = null, string? MonthlySetting = null, string? WeekendSetting = null,
	bool? IsPublicHolidaysIncluded = null, IReadOnlyList<DateTime>? PublicHolidayDates = null, bool? IsIntermediatePricesIncluded = null,
	IReadOnlyList<IntermediatePriceDto?>? IntermediatePrices = null, Guid? IdFirstSector = null) : IPanelPricing;

/// <summary>Lettura del pannello «Modifica pacchetto», con la versione da rimandare.</summary>
public sealed record PackageDto(
	Guid IdPackage, string DefaultLanguage, IReadOnlyList<PackageTranslationDto> Translations, int? MaxAdditionalItemQuantity, int? MaxPeopleQuantity,
	IReadOnlyList<PackageItemDto> Items, string? IncludedServices, IReadOnlyList<Guid> IdSectorAreas, bool IsSectorRestricted, IReadOnlyList<Guid> IdSectors,
	bool IsDefault, bool IsDefaultOnline, bool IsOnlineEnabled, bool IsOnlineOnly, IReadOnlyList<ReducedSeasonalPriceDto> ReducedSeasonalPrices,
	IReadOnlyList<PanelSectorPriceDto> SectorPrices, IReadOnlyList<PanelPeriodPriceDto> PeriodPrices, decimal? VatRate, string? CalculationMethod,
	bool IsCumulative, string? MonthlySetting, string? WeekendSetting, bool IsPublicHolidaysIncluded, IReadOnlyList<DateTime> PublicHolidayDates,
	bool IsIntermediatePricesIncluded, IReadOnlyList<IntermediatePriceDto> IntermediatePrices, string Version);

/// <summary>Pannelli degli articoli/servizi aggiuntivi.</summary>
/// <param name="IdAdditionalItem">Solo nella modifica.</param>
/// <param name="IdPackages">Pacchetti a cui è legato; vuoto = tutti.</param>
public sealed record SaveAdditionalItemRequest(
	string? IdAdditionalItem = null, Guid? IdArticle = null, IReadOnlyList<Guid>? IdPackages = null, bool? IsOnlineEnabled = null, bool? IsOnlineOnly = null,
	bool? IsMapAssignable = null, IReadOnlyList<PanelSectorPriceDto?>? SectorPrices = null, IReadOnlyList<PanelPeriodPriceDto?>? PeriodPrices = null,
	decimal? VatRate = null, string? CalculationMethod = null, bool? IsCumulative = null, string? MonthlySetting = null, string? WeekendSetting = null,
	bool? IsPublicHolidaysIncluded = null, IReadOnlyList<DateTime>? PublicHolidayDates = null, bool? IsIntermediatePricesIncluded = null,
	IReadOnlyList<IntermediatePriceDto?>? IntermediatePrices = null, Guid? IdFirstSector = null) : IPanelPricing;

public sealed record AdditionalItemDto(
	Guid IdAdditionalItem, Guid? IdArticle, IReadOnlyList<Guid> IdPackages, bool IsOnlineEnabled, bool IsOnlineOnly, bool IsMapAssignable,
	IReadOnlyList<PanelSectorPriceDto> SectorPrices, IReadOnlyList<PanelPeriodPriceDto> PeriodPrices, decimal? VatRate, string? CalculationMethod,
	bool IsCumulative, string? MonthlySetting, string? WeekendSetting, bool IsPublicHolidaysIncluded, IReadOnlyList<DateTime> PublicHolidayDates,
	bool IsIntermediatePricesIncluded, IReadOnlyList<IntermediatePriceDto> IntermediatePrices, string Version);

/// <summary>Campi della tab Listino comuni a pacchetti e articoli aggiuntivi.</summary>
public interface IPanelPricing
{
	IReadOnlyList<PanelSectorPriceDto?>? SectorPrices { get; }
	IReadOnlyList<PanelPeriodPriceDto?>? PeriodPrices { get; }
	decimal? VatRate { get; }
	string? CalculationMethod { get; }
	bool? IsCumulative { get; }
	string? MonthlySetting { get; }
	string? WeekendSetting { get; }
	bool? IsPublicHolidaysIncluded { get; }
	IReadOnlyList<DateTime>? PublicHolidayDates { get; }
	bool? IsIntermediatePricesIncluded { get; }
	IReadOnlyList<IntermediatePriceDto?>? IntermediatePrices { get; }
	Guid? IdFirstSector { get; }
}

/// <summary>Un articolo dell'elenco fisso con gli articoli del magazzino che lo sono.</summary>
public sealed record PackageArticleDto(string Article, IReadOnlyList<PackageArticleItemDto> Items);

public sealed record PackageArticleItemDto(Guid IdInventoryItem, string ItemName, int TotalQuantity);
