namespace Module.Catalog.Application.Dtos;

/// <summary>Impostazioni › Opzioni prenotazioni online (postazioni).</summary>
/// <param name="IsSuspendedByPlatform">Vendita online sospesa dal systemadmin o per abbonamento: sola lettura.</param>
/// <param name="IsBlocked">«Blocca prenotazioni online» del gestore.</param>
/// <param name="SurchargeType">disable, percentage, fixed.</param>
/// <param name="Scope">all, contacts_only («Consenti prenotazioni online a»).</param>
/// <param name="PaymentMethods">pay_now, pay_at_property, pay_at_property_no_card, deposit_half, pay_at_property_prepaid.</param>
/// <param name="AllowedSpotIds">Postazioni prenotabili online, se <paramref name="IsLocationRestricted"/>.</param>
/// <param name="AllowedPeriods">Periodi prenotabili online, se <paramref name="IsPeriodRestricted"/>.</param>
/// <param name="DepositPercent">Percentuale dell'acconto online (deposit_half), per postazioni, servizi e tavoli.</param>
public sealed record OnlineSettingsDto(
	bool IsEnabled, bool IsSuspendedByPlatform, bool IsMapPick, bool IsLocationRestricted, IReadOnlyList<Guid> AllowedSpotIds,
	bool IsPeriodRestricted, IReadOnlyList<DateRangeDto> AllowedPeriods, string SurchargeType, decimal SurchargeValue, bool IsBlocked,
	bool RequiresManualConfirmation, bool AllowsSameDayBooking, bool AllowsHalfDay, TimeOnly? MorningFrom, TimeOnly? MorningTo,
	TimeOnly? AfternoonFrom, TimeOnly? AfternoonTo, TimeOnly? AfternoonConversionTime, bool AllowsSeasonal, bool AllowsSharing,
	short? MaxSpotsPerBooking, short? MaxBookingsPerDay, short? BookingHorizonDays, string Scope, IReadOnlyList<string> PaymentMethods,
	string? UsefulInfo, string? GoodToKnow, string OnlineBookingBlock, short DepositPercent);

/// <summary>Campi delle opzioni online comuni ai due salvataggi (quello del pannello e quello solo delle opzioni).</summary>
public interface IOnlineSettingsFields
{
	string SurchargeType { get; }
	decimal SurchargeValue { get; }
	string Scope { get; }
	IReadOnlyList<string> PaymentMethods { get; }
	IReadOnlyList<Guid>? AllowedSpotIds { get; }
	IReadOnlyList<DateRangeDto>? AllowedPeriods { get; }
	TimeOnly? MorningFrom { get; }
	TimeOnly? MorningTo { get; }
	TimeOnly? AfternoonFrom { get; }
	TimeOnly? AfternoonTo { get; }
	short? MaxSpotsPerBooking { get; }
	short? MaxBookingsPerDay { get; }
	short? BookingHorizonDays { get; }
	string? UsefulInfo { get; }
	string? GoodToKnow { get; }
}

/// <summary>Codici della chiusura anticipata della prenotazione online e ore corrispondenti.</summary>
public static class OnlineBookingBlocks
{
	public const string Disabled = "disabled";

	public static readonly IReadOnlyDictionary<string, short?> Hours = new Dictionary<string, short?>
	{
		[Disabled] = null,
		["three_hours_before"] = 3,
		["five_hours_before"] = 5,
		["eight_hours_before"] = 8,
		["twelve_hours_before"] = 12,
		["twenty_four_hours_before"] = 24,
		["forty_eight_hours_before"] = 48,
		["seventy_two_hours_before"] = 72,
	};

	public static string Code(short? hours) => Hours.First(h => h.Value == hours).Key;
}

/// <summary>
/// Pannello «Opzioni prenotazioni online»: le opzioni, i limiti di booking e la legenda, con la versione di tutto quello
/// che il salvataggio scrive.
/// </summary>
/// <param name="Slug">Indirizzo dello stabilimento sul sito pubblico, per il codice iframe; solo in lettura, fuori dalla versione.</param>
/// <param name="IsBlocked">Blocco del pagamento online.</param>
/// <param name="OnlineBookingBlock">Chiusura anticipata della prenotazione online di postazioni (<see cref="OnlineBookingBlocks"/>).</param>
/// <param name="DepositPercent">Percentuale dell'acconto online (deposit_half), da 10 a 90; 50 se mai salvata.</param>
public sealed record OnlineSettingsPageDto(
	bool IsEnabled, bool IsSuspendedByPlatform, string? Slug, bool IsMapPick, bool IsLocationRestricted, IReadOnlyList<Guid> AllowedSpotIds,
	bool IsPeriodRestricted, IReadOnlyList<DateRangeDto> AllowedPeriods, string SurchargeType, decimal SurchargeValue, bool IsBlocked,
	string OnlineBookingBlock, bool RequiresManualConfirmation, bool AllowsSameDayBooking, bool AllowsHalfDay, TimeOnly? MorningFrom,
	TimeOnly? MorningTo, TimeOnly? AfternoonFrom, TimeOnly? AfternoonTo, TimeOnly? AfternoonConversionTime, bool AllowsSeasonal,
	bool AllowsSharing, short? MaxSpotsPerBooking, short? MaxBookingsPerDay, short? BookingHorizonDays, string Scope,
	IReadOnlyList<string> PaymentMethods, string? UsefulInfo, string? GoodToKnow, short DepositPercent, IReadOnlyList<StayLimitDto> StayLimits,
	IReadOnlyList<LegendPageItemDto> Legend, string Version);

/// <summary>Voce della legenda come la gestisce il pannello: con il suo id.</summary>
public sealed record LegendPageItemDto(Guid Id, string Label, Guid? IconId, string? IconUrl);

/// <summary>Salvataggio del pannello: tutte le opzioni e tutte le righe di limiti e legenda.</summary>
/// <param name="DepositPercent">Percentuale dell'acconto online, da 10 a 90; null = resta quella salvata (50 se mai salvata).</param>
public sealed record SaveOnlineSettingsPageRequest(
	bool IsEnabled, bool IsMapPick, bool IsLocationRestricted, IReadOnlyList<Guid>? AllowedSpotIds, bool IsPeriodRestricted,
	IReadOnlyList<DateRangeDto>? AllowedPeriods, string SurchargeType, decimal SurchargeValue, bool IsBlocked, string? OnlineBookingBlock,
	bool RequiresManualConfirmation, bool AllowsSameDayBooking, bool AllowsHalfDay, TimeOnly? MorningFrom, TimeOnly? MorningTo,
	TimeOnly? AfternoonFrom, TimeOnly? AfternoonTo, TimeOnly? AfternoonConversionTime, bool AllowsSeasonal, bool AllowsSharing,
	short? MaxSpotsPerBooking, short? MaxBookingsPerDay, short? BookingHorizonDays, string Scope, IReadOnlyList<string> PaymentMethods,
	string? UsefulInfo, string? GoodToKnow, IReadOnlyList<SaveStayLimitItem?>? StayLimits, IReadOnlyList<SaveLegendPageItem?>? Legend,
	short? DepositPercent = null)
	: IOnlineSettingsFields;

/// <param name="Id">null = limite nuovo.</param>
public sealed record SaveStayLimitItem(Guid? Id, Guid? SectorId, DateOnly? StartsOn, DateOnly? EndsOn, short? MinDays, short? MaxDays);

/// <param name="Id">null, o un id che non è dello stabilimento = voce nuova.</param>
/// <param name="IconId">Icona del catalogo; null con <paramref name="IconUrl"/> valorizzato = resta l'icona che la voce ha.</param>
public sealed record SaveLegendPageItem(Guid? Id, string? Label, Guid? IconId, string? IconUrl);

/// <summary>Opzioni della prenotazione online dei servizi.</summary>
/// <param name="SectionTitle">Titolo del pannello dei servizi sul sito.</param>
public sealed record ServiceOnlineSettingsDto(
	bool IsEnabled, string SurchargeType, decimal SurchargeValue, bool RequiresManualConfirmation, string? SectionTitle, string? UsefulInfo,
	IReadOnlyList<string> PaymentMethods);

/// <summary>Popup delle opzioni dei servizi: le opzioni e la versione da rimandare in <c>If-Match</c>.</summary>
public sealed record ServiceOnlineSettingsPageDto(
	bool IsEnabled, string SurchargeType, decimal SurchargeValue, bool RequiresManualConfirmation, string? SectionTitle, string? UsefulInfo,
	IReadOnlyList<string> PaymentMethods, string Version);

public sealed record SaveServiceOnlineSettingsRequest(
	bool IsEnabled, string SurchargeType, decimal SurchargeValue, bool RequiresManualConfirmation, string? SectionTitle, string? UsefulInfo,
	IReadOnlyList<string> PaymentMethods);

/// <summary>Limite di giorni prenotabili online per fila/settore e periodo (almeno uno fra minimo e massimo).</summary>
public sealed record StayLimitDto(Guid Id, Guid SectorId, DateOnly StartsOn, DateOnly EndsOn, short? MinDays, short? MaxDays);

public sealed record SaveStayLimitRequest(Guid SectorId, DateOnly StartsOn, DateOnly EndsOn, short? MinDays, short? MaxDays);

/// <param name="IconId">Icona del catalogo della mappa (<c>GET /map/icon-catalog</c>).</param>
public sealed record LegendItemDto(string Label, Guid? IconId, string? IconUrl);

public sealed record SaveLegendItem(string Label, Guid? IconId);

public sealed record SaveLegendRequest(IReadOnlyList<SaveLegendItem> Items);
