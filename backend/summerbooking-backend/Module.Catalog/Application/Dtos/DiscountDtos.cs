namespace Module.Catalog.Application.Dtos;

public sealed record DiscountQuery(string? Search, int Page = 1, int PageSize = 50, string? SortBy = null, string? SortDir = null);

public static class DiscountSortFields
{
	public const string Code = "code";
	public const string Value = "value";
	public static readonly IReadOnlySet<string> All = new HashSet<string> { Code, Value };
}

/// <summary>Sconto o voucher. Quattro tipologie: con o senza codice (<paramref name="RequiresCode"/>) e con o senza opzioni
/// personalizzate (<paramref name="Scope"/> = custom con file/settori e categorie di servizi).</summary>
/// <param name="Code">«Codice sconto»: quello da digitare, o il nome di uno sconto automatico.</param>
/// <param name="Type">percentage (1–100) o fixed (sul totale).</param>
/// <param name="Scope">all, custom, without_custom.</param>
/// <param name="ServiceCategories">bar, normal, hourly, additional (con scope personalizzato).</param>
/// <param name="Channel">manager_and_online, manager_only, online_only.</param>
/// <param name="MaxUses">null = illimitato.</param>
/// <param name="Periods">Periodi, ognuno con i suoi giorni e le sue fasce.</param>
/// <param name="Weekdays">Senza periodi, i giorni dello sconto; con i periodi, i loro giorni se sono uguali in tutti, altrimenti vuoto.</param>
/// <param name="TimeRanges">Come <paramref name="Weekdays"/>, per le fasce orarie.</param>
public sealed record DiscountDto(
	Guid Id, string Code, string? Name, bool RequiresCode, string Type, decimal Value, string Scope, IReadOnlyList<string> ServiceCategories,
	IReadOnlyList<Guid> SectorIds, string Channel, int? MaxUses, int UsedCount, bool IsActive, IReadOnlyList<DiscountPeriodDto> Periods,
	IReadOnlyList<string> Weekdays, IReadOnlyList<DateRangeTimeDto> TimeRanges);

/// <summary>Periodo di validità di uno sconto.</summary>
/// <param name="Weekdays">Giorni del periodo (vuoto = tutti). Nel salvataggio null = quelli dello sconto.</param>
/// <param name="TimeRanges">Fasce del periodo (vuoto = tutto il giorno). Nel salvataggio null = quelle dello sconto.</param>
public sealed record DiscountPeriodDto(
	DateOnly StartsOn, DateOnly EndsOn, IReadOnlyList<string>? Weekdays = null, IReadOnlyList<DateRangeTimeDto>? TimeRanges = null);

public sealed record SaveDiscountRequest(
	string Code, string? Name, bool RequiresCode, string Type, decimal Value, string Scope, IReadOnlyList<string>? ServiceCategories,
	IReadOnlyList<Guid>? SectorIds, string Channel, int? MaxUses, bool IsActive, IReadOnlyList<DiscountPeriodDto>? Periods,
	IReadOnlyList<string>? Weekdays, IReadOnlyList<DateRangeTimeDto>? TimeRanges);

/// <summary>Campi della tabella di Impostazioni › Sconti e voucher.</summary>
public static class DiscountTableFields
{
	public const string VoucherName = "voucherName";
	public const string ValidFrom = "validFrom";
	public const string ValidTo = "validTo";
	public const string DiscountType = "discountType";
	public const string DiscountValue = "discountValue";

	public static readonly string[] All = [VoucherName, ValidFrom, ValidTo, DiscountType, DiscountValue];
}

/// <summary>Riga della tabella degli sconti.</summary>
/// <param name="VoucherName">Nome, o codice se il nome manca.</param>
/// <param name="ValidFrom">Primo giorno dei periodi (mezzanotte UTC); null senza periodi.</param>
/// <param name="ValidTo">Ultimo giorno dei periodi (mezzanotte UTC); null senza periodi.</param>
/// <param name="DiscountType">percentage o fixed.</param>
public sealed record VoucherRowDto(Guid IdVoucher, string VoucherName, DateTime? ValidFrom, DateTime? ValidTo, string DiscountType, decimal DiscountValue);

/// <summary>
/// Voce della tendina degli sconti da dare come voucher nell'eliminazione delle prenotazioni, con gli utilizzi: chi dà lo
/// sconto a più prenotazioni di quanti utilizzi restano lo sa prima di confermare.
/// </summary>
/// <param name="Value">Nome, o codice se il nome manca.</param>
/// <param name="MaxUses">Utilizzi massimi; null senza limite.</param>
/// <param name="UsedCount">Utilizzi già fatti.</param>
/// <param name="RemainingUses">Utilizzi rimasti; null senza limite.</param>
public sealed record DiscountVoucherComboboxItem(Guid Id, string Value, int? MaxUses, int UsedCount, int? RemainingUses);

/// <summary>Sconti su cui agisce un'operazione in blocco della pagina.</summary>
public sealed record VoucherIdsRequest(IReadOnlyList<Guid>? IdVouchers);

/// <summary>Fascia oraria <c>HH:mm</c>, da <paramref name="From"/> compreso a <paramref name="To"/> escluso.</summary>
public sealed record VoucherTimeSlotDto(string? From, string? To);

/// <summary>Periodo del popup: giorni e fasce sono del periodo.</summary>
/// <param name="ValidFrom">Primo giorno; vale il giorno UTC.</param>
/// <param name="ValidTo">Ultimo giorno, compreso; vale il giorno UTC.</param>
/// <param name="DaysOfWeek">Giorni ISO, 1 = lunedì … 7 = domenica.</param>
/// <param name="TimeSlots">Vuoto = tutto il giorno.</param>
public sealed record VoucherPeriodDto(DateTime? ValidFrom, DateTime? ValidTo, IReadOnlyList<int?>? DaysOfWeek, IReadOnlyList<VoucherTimeSlotDto?>? TimeSlots);

/// <summary>Salvataggio dei popup «Aggiungi» e «Modifica»: sempre tutto lo sconto.</summary>
/// <param name="IdVoucher">Solo nella modifica.</param>
/// <param name="DiscountType">percentage o fixed.</param>
/// <param name="DiscountScope">all, custom o without_custom.</param>
/// <param name="ServiceCategories">bar, normal, hourly, additional.</param>
/// <param name="MaxUseQuantity">null = illimitato.</param>
public sealed record SaveVoucherRequest(
	string? IdVoucher, string? VoucherName, string? VoucherCode, bool? IsCodeRequired, IReadOnlyList<VoucherPeriodDto?>? ValidityPeriods,
	string? DiscountType, decimal? DiscountValue, string? DiscountScope, IReadOnlyList<string?>? ServiceCategories, IReadOnlyList<Guid>? IdSectors,
	int? MaxUseQuantity, bool? IsEnabled);

/// <summary>Lettura del popup di modifica.</summary>
public sealed record VoucherDto(
	Guid IdVoucher, string? VoucherName, string VoucherCode, bool IsCodeRequired, IReadOnlyList<VoucherPeriodReadDto> ValidityPeriods,
	string DiscountType, decimal DiscountValue, string DiscountScope, IReadOnlyList<string> ServiceCategories, IReadOnlyList<Guid> IdSectors,
	int? MaxUseQuantity, bool IsEnabled, string Version);

public sealed record VoucherPeriodReadDto(DateTime ValidFrom, DateTime ValidTo, IReadOnlyList<int> DaysOfWeek, IReadOnlyList<VoucherTimeSlotReadDto> TimeSlots);

public sealed record VoucherTimeSlotReadDto(string From, string To);
