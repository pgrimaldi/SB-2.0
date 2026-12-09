using System.Text.Json.Serialization;

namespace Module.Catalog.Application.Dtos;

/// <summary>Campi ordinabili delle tabelle di Impostazioni › Servizi.</summary>
public static class ServicePanelSortFields
{
	public const string ServiceName = "serviceName";
	public const string Category = "category";
	public const string Price = "price";
}

/// <summary>Righe delle tabelle di Impostazioni › Servizi.</summary>
/// <param name="Category">Categoria bar (codice), o null.</param>
public sealed record BarServiceRowDto(Guid IdBarService, string ServiceName, string? Category, decimal Price);

public sealed record StandardServiceRowDto(Guid IdStandardService, string ServiceName, decimal Price);

public sealed record HourlyServiceRowDto(Guid IdHourlyService, string ServiceName);

public sealed record AutomaticPriceRowDto(Guid IdAutomaticPrice, string ServiceName, decimal Price);

public sealed record TableServiceRowDto(Guid IdTableService, string ServiceName);

/// <summary>Elementi di una tab su cui agisce un'eliminazione o una duplicazione: vale il campo della tab.</summary>
public sealed record ServicePanelIdsRequest(
	IReadOnlyList<Guid>? IdBarServices = null, IReadOnlyList<Guid>? IdStandardServices = null, IReadOnlyList<Guid>? IdHourlyServices = null,
	IReadOnlyList<Guid>? IdAutomaticPrices = null, IReadOnlyList<Guid>? IdTableServices = null);

/// <summary>Nome e descrizione in una lingua.</summary>
/// <param name="Language">it, en, fr, de, es, ar, zh.</param>
public sealed record PanelTranslationDto(string? Language, string? ServiceName, string? Description);

public sealed record VariantPanelDto(string? VariantName, decimal? Price);

/// <param name="IdPeriod">La <c>key</c> del periodo tariffario.</param>
public sealed record PeriodPricePanelDto(short? IdPeriod, decimal? Price);

/// <summary>Una durata di una disponibilità oraria.</summary>
/// <param name="TimeSlot">ten_minutes, fifteen_minutes, thirty_minutes, forty_five_minutes, one_hour, one_hour_thirty_minutes, two_hours, three_hours, four_hours, five_hours, six_hours.</param>
/// <param name="IdTimeSlot">Id della durata già salvata (quello dei preventivi e delle prenotazioni); null = mai salvata.</param>
public sealed record TimeSlotPricePanelDto(string? TimeSlot, bool? IsEnabled, decimal? Price, Guid? IdTimeSlot = null);

/// <summary>Disponibilità di un servizio orario.</summary>
/// <param name="DaysOfWeek">1 = lunedì … 7 = domenica; vuoto = tutti.</param>
/// <param name="IdCustomTimeSlot">Id della durata personalizzata già salvata.</param>
public sealed record AvailabilityPanelDto(
	string? StartTime, string? EndTime, IReadOnlyList<int?>? DaysOfWeek, IReadOnlyList<TimeSlotPricePanelDto?>? TimeSlotPrices,
	bool? IsCustomTimeSlotEnabled, int? CustomTimeSlotMinuteQuantity, decimal? CustomTimeSlotPrice, decimal? VatRate,
	int? MaxBookingPerTimeSlotQuantity, bool? HasFixedTimeSlots, Guid? IdCustomTimeSlot = null);

public sealed record PeriodAvailabilityPanelDto(short? IdPeriod, IReadOnlyList<AvailabilityPanelDto?>? AvailabilityOptions);

/// <summary>Opzione di prenotazione; <paramref name="AvailabilityOptions"/> solo per i servizi orari.</summary>
/// <param name="Weekdays">monday…sunday; vuoto = tutti. Solo servizi orari.</param>
public sealed record BookingOptionPanelDto(
	DateTime? DateFrom, DateTime? DateTo, IReadOnlyList<string?>? Weekdays, string? ManagementStartTime, string? ManagementEndTime,
	string? OnlineStartTime, string? OnlineEndTime, int? MaxBookingPerHourQuantity, int? MaxBookingPerDayQuantity, int? MaxPerSlot,
	int? IntervalMinutes, int? MinItemPerBookingQuantity, int? MaxItemPerBookingQuantity,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<AvailabilityPanelDto?>? AvailabilityOptions = null);

/// <summary>
/// Corpo della creazione e dei salvataggi dei pannelli dei servizi bar, dei servizi e dei servizi orari. Ogni salvataggio
/// legge solo i campi della sua tab; l'id è quello del tipo di servizio.
/// </summary>
/// <param name="DefaultLanguage">Lingua principale: il nome è obbligatorio in questa lingua.</param>
/// <param name="Category">Solo bar: codice della categoria.</param>
/// <param name="Icon">Codice dell'icona, o l'icona letta.</param>
public sealed record SaveServicePanelRequest(
	string? IdBarService = null, string? IdStandardService = null, string? IdHourlyService = null, string? DefaultLanguage = null,
	IReadOnlyList<PanelTranslationDto?>? Translations = null, string? Category = null, string? Icon = null, bool? IsHighlighted = null,
	decimal? Price = null, decimal? VatRate = null, IReadOnlyList<VariantPanelDto?>? Variants = null, bool? IsPeriodPricingEnabled = null,
	IReadOnlyList<PeriodPricePanelDto?>? PeriodPrices = null, IReadOnlyList<AvailabilityPanelDto?>? AvailabilityOptions = null,
	IReadOnlyList<PeriodAvailabilityPanelDto?>? PeriodAvailabilities = null, IReadOnlyList<Guid>? IdSectors = null,
	bool? IsOnlinePurchaseEnabled = null, IReadOnlyList<BookingOptionPanelDto?>? BookingOptions = null);

/// <summary>Tab Info Generali dei servizi bar.</summary>
public sealed record BarServiceGeneralDto(
	Guid IdBarService, string DefaultLanguage, IReadOnlyList<PanelTranslationDto> Translations, string? Category, string? Icon, string? ImageUrl,
	bool IsHighlighted, string Version);

/// <summary>Tab Info Generali dei servizi e dei servizi orari: c'è l'id del tipo letto.</summary>
public sealed record ServiceGeneralDto(
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? IdStandardService,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? IdHourlyService,
	string DefaultLanguage, IReadOnlyList<PanelTranslationDto> Translations, string? Icon, string? ImageUrl, bool IsHighlighted, string Version);

/// <summary>Tab Prezzi: varianti solo per i bar; prezzi per periodo per bar e servizi; disponibilità per i servizi orari.</summary>
public sealed record ServicePricesDto(
	decimal Price, decimal? VatRate,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<VariantPanelDto>? Variants,
	bool IsPeriodPricingEnabled,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<PeriodPricePanelDto>? PeriodPrices,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<AvailabilityPanelDto>? AvailabilityOptions,
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<PeriodAvailabilityPanelDto>? PeriodAvailabilities,
	IReadOnlyList<Guid> IdSectors, bool IsOnlinePurchaseEnabled, string Version);

public sealed record ServiceBookingOptionsDto(IReadOnlyList<BookingOptionPanelDto> BookingOptions, string Version);

/// <summary>Fascia oraria <c>HH:mm</c>.</summary>
public sealed record TimeRangePanelDto(string? StartTime, string? EndTime);

/// <summary>Periodo di validità di un prezzo automatico.</summary>
public sealed record ValidityPeriodPanelDto(DateTime? DateFrom, DateTime? DateTo, IReadOnlyList<int?>? DaysOfWeek, IReadOnlyList<TimeRangePanelDto?>? TimeSlots);

/// <summary>Corpo della creazione e dei salvataggi dei pannelli dei prezzi automatici.</summary>
public sealed record SaveAutomaticPricePanelRequest(
	string? IdAutomaticPrice = null, string? DefaultLanguage = null, IReadOnlyList<PanelTranslationDto?>? Translations = null, string? Icon = null,
	decimal? Price = null, decimal? VatRate = null, bool? IsOnlinePurchaseEnabled = null, IReadOnlyList<ValidityPeriodPanelDto?>? ValidityPeriods = null,
	IReadOnlyList<Guid>? IdBarServices = null, IReadOnlyList<Guid>? IdStandardServices = null, IReadOnlyList<Guid>? IdHourlyServices = null,
	bool? IsPricePerServiceEnabled = null, IReadOnlyList<Guid>? IdSectors = null);

public sealed record AutomaticPriceGeneralDto(
	Guid IdAutomaticPrice, string DefaultLanguage, IReadOnlyList<PanelTranslationDto> Translations, string? Icon, string? ImageUrl, string Version);

public sealed record AutomaticPriceValidityDto(
	decimal Price, decimal? VatRate, bool IsOnlinePurchaseEnabled, IReadOnlyList<ValidityPeriodPanelDto> ValidityPeriods,
	IReadOnlyList<Guid> IdBarServices, IReadOnlyList<Guid> IdStandardServices, IReadOnlyList<Guid> IdHourlyServices,
	bool IsPricePerServiceEnabled, IReadOnlyList<Guid> IdSectors, string Version);

/// <summary>Servizi dello stabilimento per «Validità sui servizi».</summary>
public sealed record AutomaticPriceServicesDto(
	IReadOnlyList<Shared.Dtos.ComboboxItem> BarServices, IReadOnlyList<Shared.Dtos.ComboboxItem> StandardServices,
	IReadOnlyList<Shared.Dtos.ComboboxItem> HourlyServices);

/// <summary>Un giorno di una disponibilità del servizio tavoli.</summary>
/// <param name="DayOfWeek">1 = lunedì … 7 = domenica.</param>
/// <param name="StartTime">Inizio della prima fascia del giorno.</param>
/// <param name="OtherTimeSlots">Le altre fasce del giorno, in ordine di inizio.</param>
public sealed record TableDayPanelDto(int? DayOfWeek, bool? IsEnabled, string? StartTime, string? EndTime, IReadOnlyList<TimeRangePanelDto?>? OtherTimeSlots);

public sealed record TableAvailabilityPanelDto(DateTime? DateFrom, DateTime? DateTo, IReadOnlyList<TableDayPanelDto?>? Days);

public sealed record TableGroupPanelDto(int? TableQuantity, int? SeatPerTableQuantity);

/// <summary>Corpo della creazione e dei salvataggi dei pannelli dei servizi tavoli.</summary>
/// <param name="AvailabilityMode">tables o seats.</param>
/// <param name="BookingPayment">none o deposit.</param>
/// <param name="DepositMode">total o per_person.</param>
public sealed record SaveTableServicePanelRequest(
	string? IdTableService = null, string? DefaultLanguage = null, IReadOnlyList<PanelTranslationDto?>? Translations = null,
	bool? IsHighlighted = null, IReadOnlyList<TableAvailabilityPanelDto?>? Availabilities = null, string? AvailabilityMode = null,
	IReadOnlyList<TableGroupPanelDto?>? TableGroups = null, int? TotalSeatQuantity = null, int? AverageMealMinutes = null,
	int? MaxBookingPerTimeSlotQuantity = null, int? MinSeatPerBookingQuantity = null, int? MaxSeatPerBookingQuantity = null,
	string? BookingPayment = null, string? DepositMode = null, decimal? DepositPercentage = null, decimal? DepositAmount = null,
	bool? IsOnlineBookingEnabled = null);

public sealed record TableServiceGeneralDto(
	Guid IdTableService, string DefaultLanguage, IReadOnlyList<PanelTranslationDto> Translations, bool IsHighlighted, string Version);

public sealed record TableServiceAvailabilityBookingsDto(
	IReadOnlyList<TableAvailabilityPanelDto> Availabilities, string AvailabilityMode, IReadOnlyList<TableGroupPanelDto> TableGroups,
	int? TotalSeatQuantity, int? AverageMealMinutes, int? MaxBookingPerTimeSlotQuantity, int? MinSeatPerBookingQuantity,
	int? MaxSeatPerBookingQuantity, string BookingPayment, string DepositMode, decimal? DepositPercentage, decimal? DepositAmount,
	bool IsOnlineBookingEnabled, string Version);
