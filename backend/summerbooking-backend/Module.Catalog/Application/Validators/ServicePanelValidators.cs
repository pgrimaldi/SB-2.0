using BuildingBlocks.Application.Validation;
using FluentValidation;
using FluentValidation.Results;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Localization;
using Shared.Utils;

namespace Module.Catalog.Application.Validators;

/// <summary>Regole comuni dei pannelli di Impostazioni › Servizi.</summary>
internal static class PanelRules
{
	public const int NameMaxLength = 255;
	public const int DescriptionMaxLength = 10_000;
	public const decimal MaxPrice = 100_000m;
	public const int MaxSectors = 500;
	public const int MaxValidityPeriods = 50;
	public const int MaxTimeRanges = 20;

	/// <summary>Durate dei servizi orari per codice, nell'ordine in cui le mostra il pannello.</summary>
	public static readonly IReadOnlyList<(string Code, short Minutes)> Durations =
	[
		("ten_minutes", 10), ("fifteen_minutes", 15), ("thirty_minutes", 30), ("forty_five_minutes", 45), ("one_hour", 60),
		("one_hour_thirty_minutes", 90), ("two_hours", 120), ("three_hours", 180), ("four_hours", 240), ("five_hours", 300), ("six_hours", 360),
	];

	/// <summary>Le durate che il pannello mostra; le altre tornano come sono state lette.</summary>
	public const int IntegratedDurations = 8;

	public static short? Minutes(string? code) => Durations.FirstOrDefault(d => d.Code == code) is { Code: not null } d ? d.Minutes : null;

	public static TimeOnly? Time(string? value) => SaveBathhouseGeneralRequestValidator.Time(value);

	public static void Fail<T>(ValidationContext<T> ctx, string field, string code, IReadOnlyDictionary<string, object?>? state = null)
		=> ctx.AddFailure(new ValidationFailure(field, code) { ErrorCode = code, CustomState = state });

	public static IReadOnlyDictionary<string, object?> Max(object max) => new Dictionary<string, object?> { ["max"] = max };

	/// <summary>
	/// Lingua principale e testi: nome obbligatorio nella lingua principale; nelle altre lingue il nome è obbligatorio se c'è la
	/// descrizione. Ogni lingua al massimo una volta.
	/// </summary>
	public static void Translations<T>(string? defaultLanguage, IReadOnlyList<PanelTranslationDto?>? items, ValidationContext<T> ctx)
	{
		if (string.IsNullOrEmpty(defaultLanguage))
			Fail(ctx, "defaultLanguage", ValidationErrorCodes.Required);
		else if (!SupportedLanguages.TryParse(defaultLanguage, out _))
			Fail(ctx, "defaultLanguage", ValidationErrorCodes.Invalid);
		var list = items ?? [];
		if (list.Any(t => t is null || !SupportedLanguages.TryParse(t.Language, out _))
			|| list.Select(t => t!.Language!.ToLowerInvariant()).Distinct().Count() != list.Count)
		{
			Fail(ctx, "translations", ValidationErrorCodes.Invalid);
			return;
		}
		var main = SupportedLanguages.TryParse(defaultLanguage, out var language) ? language : (AppLanguage?)null;
		var invalidOthers = false;
		for (var i = 0; i < list.Count; i++)
		{
			var t = list[i]!;
			SupportedLanguages.TryParse(t.Language, out var l);
			if (l == main)
			{
				if (string.IsNullOrWhiteSpace(t.ServiceName))
					Fail(ctx, $"translations[{i}].serviceName", ValidationErrorCodes.Required);
				else if (t.ServiceName.Trim().Length > NameMaxLength)
					Fail(ctx, $"translations[{i}].serviceName", ValidationErrorCodes.MaxLength, Max(NameMaxLength));
				if ((t.Description?.Length ?? 0) > DescriptionMaxLength)
					Fail(ctx, $"translations[{i}].description", ValidationErrorCodes.MaxLength, Max(DescriptionMaxLength));
			}
			else if (string.IsNullOrWhiteSpace(t.ServiceName) && !string.IsNullOrWhiteSpace(t.Description)
				|| (t.ServiceName?.Trim().Length ?? 0) > NameMaxLength || (t.Description?.Length ?? 0) > DescriptionMaxLength)
				invalidOthers = true;
		}
		if (main is not null && list.All(t => !string.Equals(t!.Language, SupportedLanguages.Code(main.Value), StringComparison.OrdinalIgnoreCase)))
			Fail(ctx, "translations", ValidationErrorCodes.Required);
		else if (invalidOthers)
			Fail(ctx, "translations", ValidationErrorCodes.Invalid);
	}

	public static void Price<T>(decimal? price, string field, ValidationContext<T> ctx)
	{
		if (price is null)
			Fail(ctx, field, ValidationErrorCodes.Required);
		else if (price is < 0 or > MaxPrice)
			Fail(ctx, field, ValidationErrorCodes.OutOfRange);
	}

	public static void Sectors<T>(IReadOnlyList<Guid>? ids, string field, ValidationContext<T> ctx)
	{
		if (ids is not null && (ids.Count > MaxSectors || ids.Any(id => id == Guid.Empty)))
			Fail(ctx, field, ValidationErrorCodes.Invalid);
	}

	public static bool SmallPositive(int? value) => value is null or (>= 1 and <= short.MaxValue);

	/// <summary>Una disponibilità di un servizio orario, con il prefisso del suo percorso nel corpo.</summary>
	public static void Availability<T>(AvailabilityPanelDto a, string path, ValidationContext<T> ctx)
	{
		if (a.StartTime is not null && Time(a.StartTime) is null)
			Fail(ctx, path + ".startTime", ValidationErrorCodes.Invalid);
		if (a.EndTime is not null && Time(a.EndTime) is null
			|| Time(a.StartTime) is { } from && Time(a.EndTime) is { } to && to <= from)
			Fail(ctx, path + ".endTime", ValidationErrorCodes.Invalid);
		if (a.DaysOfWeek is not null && a.DaysOfWeek.Any(d => d is null or < 1 or > 7))
			Fail(ctx, path + ".daysOfWeek", ValidationErrorCodes.Invalid);
		var slots = a.TimeSlotPrices ?? [];
		if (slots.Any(s => s is null || Minutes(s.TimeSlot) is null) || slots.Select(s => s!.TimeSlot).Distinct().Count() != slots.Count)
			Fail(ctx, path + ".timeSlotPrices", ValidationErrorCodes.Invalid);
		else
			for (var j = 0; j < slots.Count; j++)
			{
				var s = slots[j]!;
				var integrated = PanelRules.Durations.Take(IntegratedDurations).Any(d => d.Code == s.TimeSlot);
				if (s.Price is < 0 or > MaxPrice)
					Fail(ctx, $"{path}.timeSlotPrices[{j}].price", ValidationErrorCodes.OutOfRange);
				else if (s.IsEnabled == true && s.Price is null && integrated)
					Fail(ctx, $"{path}.timeSlotPrices[{j}].price", ValidationErrorCodes.Required);
			}
		if (a.CustomTimeSlotMinuteQuantity is null && (a.IsCustomTimeSlotEnabled == true || a.CustomTimeSlotPrice is not null))
			Fail(ctx, path + ".customTimeSlotMinuteQuantity", ValidationErrorCodes.Required);
		else if (a.CustomTimeSlotMinuteQuantity is < 1 or > 1440)
			Fail(ctx, path + ".customTimeSlotMinuteQuantity", ValidationErrorCodes.OutOfRange);
		if (a.CustomTimeSlotPrice is < 0 or > MaxPrice)
			Fail(ctx, path + ".customTimeSlotPrice", ValidationErrorCodes.OutOfRange);
		else if (a.IsCustomTimeSlotEnabled == true && a.CustomTimeSlotPrice is null)
			Fail(ctx, path + ".customTimeSlotPrice", ValidationErrorCodes.Required);
		if (a.VatRate is not null and (<= 0 or >= 100))
			Fail(ctx, path + ".vatRate", ValidationErrorCodes.OutOfRange);
		if (!SmallPositive(a.MaxBookingPerTimeSlotQuantity))
			Fail(ctx, path + ".maxBookingPerTimeSlotQuantity", ValidationErrorCodes.OutOfRange);
	}
}

/// <summary>Tab dei pannelli dei servizi; la creazione le comprende tutte.</summary>
public enum ServicePanelTab
{
	Create,
	General,
	Prices,
	Booking,
}

/// <summary>
/// Pannelli dei servizi bar, dei servizi e dei servizi orari. Una classe per tipo e tab (sotto), perché i validatori si
/// registrano senza parametri.
/// </summary>
public abstract class ServicePanelValidator : AbstractValidator<SaveServicePanelRequest>
{
	protected ServicePanelValidator(ServiceSaleKind kind, ServicePanelTab tab)
	{
		var all = tab == ServicePanelTab.Create;
		RuleFor(x => x).Custom((x, ctx) =>
		{
			if (all || tab == ServicePanelTab.General)
				General(kind, x, ctx);
			if (all || tab == ServicePanelTab.Prices)
				Prices(kind, x, ctx, all);
			if (all || tab == ServicePanelTab.Booking)
				Booking(kind, x, ctx);
		});
	}

	private static void General(ServiceSaleKind kind, SaveServicePanelRequest x, ValidationContext<SaveServicePanelRequest> ctx)
	{
		PanelRules.Translations(x.DefaultLanguage, x.Translations, ctx);
		if (kind == ServiceSaleKind.Bar && x.Category is not null && !Codes.TryParse<BarCategory>(x.Category, out _))
			PanelRules.Fail(ctx, "category", ValidationErrorCodes.Invalid);
		if (x.Icon is { Length: > PanelRules.NameMaxLength })
			PanelRules.Fail(ctx, "icon", ValidationErrorCodes.Invalid);
		if (x.IsHighlighted is null)
			PanelRules.Fail(ctx, "isHighlighted", ValidationErrorCodes.Invalid);
	}

	private static void Prices(ServiceSaleKind kind, SaveServicePanelRequest x, ValidationContext<SaveServicePanelRequest> ctx, bool create)
	{
		PanelRules.Price(x.Price, "price", ctx);
		if (x.VatRate is not null and (<= 0 or >= 100))
			PanelRules.Fail(ctx, "vatRate", ValidationErrorCodes.Invalid);
		if (x.IsPeriodPricingEnabled is null)
			PanelRules.Fail(ctx, "isPeriodPricingEnabled", ValidationErrorCodes.Invalid);
		if (x.IsOnlinePurchaseEnabled is null)
			PanelRules.Fail(ctx, "isOnlinePurchaseEnabled", ValidationErrorCodes.Invalid);
		PanelRules.Sectors(x.IdSectors, "idSectors", ctx);

		if (kind == ServiceSaleKind.Bar)
		{
			var variants = x.Variants ?? [];
			if (variants.Count > ServiceSaleItem.MaxVariants || variants.Any(v => v is null))
				PanelRules.Fail(ctx, "variants", ValidationErrorCodes.Invalid);
			else
				for (var i = 0; i < variants.Count; i++)
				{
					if (string.IsNullOrWhiteSpace(variants[i]!.VariantName))
						PanelRules.Fail(ctx, $"variants[{i}].variantName", ValidationErrorCodes.Required);
					else if (variants[i]!.VariantName!.Trim().Length > ServiceSaleItemVariant.NameMaxLength)
						PanelRules.Fail(ctx, $"variants[{i}].variantName", ValidationErrorCodes.MaxLength, PanelRules.Max(ServiceSaleItemVariant.NameMaxLength));
					PanelRules.Price(variants[i]!.Price, $"variants[{i}].price", ctx);
				}
		}

		if (kind != ServiceSaleKind.Hourly)
		{
			var prices = x.PeriodPrices ?? [];
			if (prices.Any(p => p?.IdPeriod is null || p.Price is < 0 or > PanelRules.MaxPrice)
				|| prices.Select(p => p!.IdPeriod).Distinct().Count() != prices.Count)
				PanelRules.Fail(ctx, "periodPrices", ValidationErrorCodes.Invalid);
			return;
		}

		var flat = x.AvailabilityOptions ?? [];
		var byPeriod = x.PeriodAvailabilities ?? [];
		if (flat.Count > ContentRules.MaxHourlyOptions || flat.Any(a => a is null) || flat.Count > 0 && x.IsPeriodPricingEnabled == true)
			PanelRules.Fail(ctx, "availabilityOptions", ValidationErrorCodes.Invalid);
		else
			for (var i = 0; i < flat.Count; i++)
				PanelRules.Availability(flat[i]!, $"availabilityOptions[{i}]", ctx);
		if (byPeriod.Count > PanelRules.MaxValidityPeriods || byPeriod.Any(p => p?.IdPeriod is null)
			|| byPeriod.Select(p => p!.IdPeriod).Distinct().Count() != byPeriod.Count
			|| byPeriod.Any(p => (p!.AvailabilityOptions?.Count ?? 0) > ContentRules.MaxHourlyOptions || (p.AvailabilityOptions ?? []).Any(a => a is null))
			|| byPeriod.Count > 0 && x.IsPeriodPricingEnabled == false)
			PanelRules.Fail(ctx, "periodAvailabilities", ValidationErrorCodes.Invalid);
		else
			for (var i = 0; i < byPeriod.Count; i++)
				for (var j = 0; j < (byPeriod[i]!.AvailabilityOptions?.Count ?? 0); j++)
					PanelRules.Availability(byPeriod[i]!.AvailabilityOptions![j]!, $"periodAvailabilities[{i}].availabilityOptions[{j}]", ctx);

		// Senza aliquota del servizio servono le aliquote di tutte le disponibilità; nella creazione si vedono tutte qui.
		if (create && x.VatRate is null)
		{
			var options = HourlyOptions(x).ToList();
			if (options.Count == 0 || options.Any(o => o.VatRate is null))
				PanelRules.Fail(ctx, "vatRate", ValidationErrorCodes.Invalid);
		}
	}

	private static void Booking(ServiceSaleKind kind, SaveServicePanelRequest x, ValidationContext<SaveServicePanelRequest> ctx)
	{
		var options = x.BookingOptions ?? [];
		if (options.Count > ServiceSaleItem.MaxBookingOptions || options.Any(o => o is null))
		{
			PanelRules.Fail(ctx, "bookingOptions", ValidationErrorCodes.Invalid);
			return;
		}
		// Servizi bar e servizi: niente giorni della settimana né massimo per fascia.
		if (kind != ServiceSaleKind.Hourly && options.Any(o => o!.Weekdays is { Count: > 0 } || o.MaxPerSlot is not null))
			PanelRules.Fail(ctx, "bookingOptions", ValidationErrorCodes.Invalid);
		for (var i = 0; i < options.Count; i++)
		{
			var o = options[i]!;
			var path = $"bookingOptions[{i}]";
			if (o.DateFrom is { } from && o.DateTo is { } to && DateOnly.FromDateTime(to.ToUniversalTime()) < DateOnly.FromDateTime(from.ToUniversalTime()))
				PanelRules.Fail(ctx, path + ".dateTo", ValidationErrorCodes.EndBeforeStart);
			foreach (var (start, end, name) in new[] { (o.ManagementStartTime, o.ManagementEndTime, "management"), (o.OnlineStartTime, o.OnlineEndTime, "online") })
			{
				if (start is not null && PanelRules.Time(start) is null)
					PanelRules.Fail(ctx, $"{path}.{name}StartTime", ValidationErrorCodes.Invalid);
				if (end is not null && PanelRules.Time(end) is null || PanelRules.Time(start) is { } s && PanelRules.Time(end) is { } e && e <= s)
					PanelRules.Fail(ctx, $"{path}.{name}EndTime", ValidationErrorCodes.Invalid);
			}
			if (kind == ServiceSaleKind.Hourly && o.Weekdays is not null && o.Weekdays.Any(d => !Codes.TryParse<Weekday>(d, out _)))
				PanelRules.Fail(ctx, path + ".weekdays", ValidationErrorCodes.Invalid);
			foreach (var (value, name) in new[]
			{
				(o.MaxBookingPerHourQuantity, "maxBookingPerHourQuantity"), (o.MaxBookingPerDayQuantity, "maxBookingPerDayQuantity"),
				(o.MaxPerSlot, "maxPerSlot"), (o.IntervalMinutes, "intervalMinutes"), (o.MinItemPerBookingQuantity, "minItemPerBookingQuantity"),
				(o.MaxItemPerBookingQuantity, "maxItemPerBookingQuantity"),
			})
				if (!PanelRules.SmallPositive(value))
					PanelRules.Fail(ctx, $"{path}.{name}", ValidationErrorCodes.Invalid);
			if (o.MinItemPerBookingQuantity is { } min && o.MaxItemPerBookingQuantity is { } max && max < min && PanelRules.SmallPositive(max))
				PanelRules.Fail(ctx, path + ".maxItemPerBookingQuantity", ValidationErrorCodes.Invalid);
			if (kind != ServiceSaleKind.Hourly)
				continue;
			var hourly = o.AvailabilityOptions ?? [];
			if (hourly.Count > ContentRules.MaxHourlyOptions || hourly.Any(a => a is null))
				PanelRules.Fail(ctx, path + ".availabilityOptions", ValidationErrorCodes.Invalid);
			else
				for (var j = 0; j < hourly.Count; j++)
					PanelRules.Availability(hourly[j]!, $"{path}.availabilityOptions[{j}]", ctx);
		}
	}

	/// <summary>Tutte le disponibilità del corpo: dei prezzi in vigore e delle opzioni di prenotazione.</summary>
	public static IEnumerable<AvailabilityPanelDto> HourlyOptions(SaveServicePanelRequest x)
		=> (x.IsPeriodPricingEnabled == true ? (x.PeriodAvailabilities ?? []).SelectMany(p => p?.AvailabilityOptions ?? []) : x.AvailabilityOptions ?? [])
			.Concat((x.BookingOptions ?? []).SelectMany(o => o?.AvailabilityOptions ?? []))
			.OfType<AvailabilityPanelDto>();
}

public sealed class BarServiceCreateValidator() : ServicePanelValidator(ServiceSaleKind.Bar, ServicePanelTab.Create);
public sealed class BarServiceGeneralValidator() : ServicePanelValidator(ServiceSaleKind.Bar, ServicePanelTab.General);
public sealed class BarServicePricesValidator() : ServicePanelValidator(ServiceSaleKind.Bar, ServicePanelTab.Prices);
public sealed class BarServiceBookingValidator() : ServicePanelValidator(ServiceSaleKind.Bar, ServicePanelTab.Booking);
public sealed class StandardServiceCreateValidator() : ServicePanelValidator(ServiceSaleKind.Normal, ServicePanelTab.Create);
public sealed class StandardServiceGeneralValidator() : ServicePanelValidator(ServiceSaleKind.Normal, ServicePanelTab.General);
public sealed class StandardServicePricesValidator() : ServicePanelValidator(ServiceSaleKind.Normal, ServicePanelTab.Prices);
public sealed class StandardServiceBookingValidator() : ServicePanelValidator(ServiceSaleKind.Normal, ServicePanelTab.Booking);
public sealed class HourlyServiceCreateValidator() : ServicePanelValidator(ServiceSaleKind.Hourly, ServicePanelTab.Create);
public sealed class HourlyServiceGeneralValidator() : ServicePanelValidator(ServiceSaleKind.Hourly, ServicePanelTab.General);
public sealed class HourlyServicePricesValidator() : ServicePanelValidator(ServiceSaleKind.Hourly, ServicePanelTab.Prices);
public sealed class HourlyServiceBookingValidator() : ServicePanelValidator(ServiceSaleKind.Hourly, ServicePanelTab.Booking);

/// <summary>Validatori dei pannelli per tipo e tab.</summary>
public static class ServicePanelValidators
{
	private static readonly Dictionary<(ServiceSaleKind, ServicePanelTab), ServicePanelValidator> All = new()
	{
		[(ServiceSaleKind.Bar, ServicePanelTab.Create)] = new BarServiceCreateValidator(),
		[(ServiceSaleKind.Bar, ServicePanelTab.General)] = new BarServiceGeneralValidator(),
		[(ServiceSaleKind.Bar, ServicePanelTab.Prices)] = new BarServicePricesValidator(),
		[(ServiceSaleKind.Bar, ServicePanelTab.Booking)] = new BarServiceBookingValidator(),
		[(ServiceSaleKind.Normal, ServicePanelTab.Create)] = new StandardServiceCreateValidator(),
		[(ServiceSaleKind.Normal, ServicePanelTab.General)] = new StandardServiceGeneralValidator(),
		[(ServiceSaleKind.Normal, ServicePanelTab.Prices)] = new StandardServicePricesValidator(),
		[(ServiceSaleKind.Normal, ServicePanelTab.Booking)] = new StandardServiceBookingValidator(),
		[(ServiceSaleKind.Hourly, ServicePanelTab.Create)] = new HourlyServiceCreateValidator(),
		[(ServiceSaleKind.Hourly, ServicePanelTab.General)] = new HourlyServiceGeneralValidator(),
		[(ServiceSaleKind.Hourly, ServicePanelTab.Prices)] = new HourlyServicePricesValidator(),
		[(ServiceSaleKind.Hourly, ServicePanelTab.Booking)] = new HourlyServiceBookingValidator(),
	};

	public static ServicePanelValidator For(ServiceSaleKind kind, ServicePanelTab tab) => All[(kind, tab)];
}

/// <summary>Pannelli dei prezzi automatici: Info Generali, Prezzi e Validità, o tutti e due nella creazione.</summary>
public abstract class AutomaticPricePanelValidator : AbstractValidator<SaveAutomaticPricePanelRequest>
{
	protected AutomaticPricePanelValidator(bool general, bool validity)
	{
		RuleFor(x => x).Custom((x, ctx) =>
		{
			if (general)
			{
				PanelRules.Translations(x.DefaultLanguage, x.Translations, ctx);
				if (x.Icon is { Length: > PanelRules.NameMaxLength })
					PanelRules.Fail(ctx, "icon", ValidationErrorCodes.Invalid);
			}
			if (!validity)
				return;
			PanelRules.Price(x.Price, "price", ctx);
			if (x.VatRate is not null and (<= 0 or >= 100))
				PanelRules.Fail(ctx, "vatRate", ValidationErrorCodes.Invalid);
			if (x.IsOnlinePurchaseEnabled is null)
				PanelRules.Fail(ctx, "isOnlinePurchaseEnabled", ValidationErrorCodes.Invalid);
			if (x.IsPricePerServiceEnabled is null)
				PanelRules.Fail(ctx, "isPricePerServiceEnabled", ValidationErrorCodes.Invalid);
			if ((x.IdBarServices?.Count ?? 0) + (x.IdStandardServices?.Count ?? 0) + (x.IdHourlyServices?.Count ?? 0) == 0)
				PanelRules.Fail(ctx, "idBarServices", ValidationErrorCodes.Required);
			foreach (var (ids, name) in new[] { (x.IdBarServices, "idBarServices"), (x.IdStandardServices, "idStandardServices"), (x.IdHourlyServices, "idHourlyServices") })
				if (ids is not null && ids.Any(id => id == Guid.Empty))
					PanelRules.Fail(ctx, name, ValidationErrorCodes.Invalid);
			PanelRules.Sectors(x.IdSectors, "idSectors", ctx);
			var periods = x.ValidityPeriods ?? [];
			if (periods.Count > PanelRules.MaxValidityPeriods || periods.Any(p => p is null))
			{
				PanelRules.Fail(ctx, "validityPeriods", ValidationErrorCodes.Invalid);
				return;
			}
			for (var i = 0; i < periods.Count; i++)
			{
				var p = periods[i]!;
				if (p.DateFrom is { } from && p.DateTo is { } to && DateOnly.FromDateTime(to.ToUniversalTime()) < DateOnly.FromDateTime(from.ToUniversalTime()))
					PanelRules.Fail(ctx, $"validityPeriods[{i}].dateTo", ValidationErrorCodes.EndBeforeStart);
				if (p.DaysOfWeek is not null && p.DaysOfWeek.Any(d => d is null or < 1 or > 7))
					PanelRules.Fail(ctx, $"validityPeriods[{i}].daysOfWeek", ValidationErrorCodes.Invalid);
				var slots = p.TimeSlots ?? [];
				if (slots.Count > PanelRules.MaxTimeRanges || slots.Any(s => s is null
					|| PanelRules.Time(s.StartTime) is not { } start || PanelRules.Time(s.EndTime) is not { } end || end <= start))
					PanelRules.Fail(ctx, $"validityPeriods[{i}].timeSlots", ValidationErrorCodes.Invalid);
			}
		});
	}
}

public sealed class AutomaticPriceCreateValidator() : AutomaticPricePanelValidator(true, true);
public sealed class AutomaticPriceGeneralValidator() : AutomaticPricePanelValidator(true, false);
public sealed class AutomaticPriceValidityValidator() : AutomaticPricePanelValidator(false, true);

/// <summary>Pannelli dei servizi tavoli: Info Generali, Disponibilità e Prenotazioni, o tutti e due nella creazione.</summary>
public abstract class TableServicePanelValidator : AbstractValidator<SaveTableServicePanelRequest>
{
	public const string Tables = "tables";
	public const string Seats = "seats";
	public const string PaymentNone = "none";
	public const string PaymentDeposit = "deposit";
	public const int MaxSlotsPerDay = 50;
	public const int MaxAvailabilities = 20;

	protected TableServicePanelValidator(bool general, bool availability)
	{
		RuleFor(x => x).Custom((x, ctx) =>
		{
			if (general)
			{
				PanelRules.Translations(x.DefaultLanguage, x.Translations, ctx);
				if (x.IsHighlighted is null)
					PanelRules.Fail(ctx, "isHighlighted", ValidationErrorCodes.Invalid);
			}
			if (availability)
				Availability(x, ctx);
		});
	}

	public static bool IsDepositMode(string? code) => Codes.TryParse<DepositMode>(code, out var m) && m != DepositMode.None;

	private static void Availability(SaveTableServicePanelRequest x, ValidationContext<SaveTableServicePanelRequest> ctx)
	{
		if (x.AvailabilityMode is not (Tables or Seats))
			PanelRules.Fail(ctx, "availabilityMode", ValidationErrorCodes.Invalid);
		var groups = x.TableGroups ?? [];
		if (x.AvailabilityMode == Tables)
		{
			if (groups.Count == 0)
				PanelRules.Fail(ctx, "tableGroups", ValidationErrorCodes.Required);
			else if (groups.Any(g => g is null || g.TableQuantity is not (>= 1 and <= 500) || g.SeatPerTableQuantity is not (>= 1 and <= 100))
				|| groups.Select(g => g!.SeatPerTableQuantity).Distinct().Count() != groups.Count)
				PanelRules.Fail(ctx, "tableGroups", ValidationErrorCodes.Invalid);
		}
		if (x.AvailabilityMode == Seats)
		{
			if (x.TotalSeatQuantity is null)
				PanelRules.Fail(ctx, "totalSeatQuantity", ValidationErrorCodes.Required);
			else if (x.TotalSeatQuantity is < 1 or > 10_000)
				PanelRules.Fail(ctx, "totalSeatQuantity", ValidationErrorCodes.OutOfRange);
		}
		if (x.AverageMealMinutes is not null and (< 10 or > 600))
			PanelRules.Fail(ctx, "averageMealMinutes", ValidationErrorCodes.OutOfRange);
		if (!PanelRules.SmallPositive(x.MaxBookingPerTimeSlotQuantity))
			PanelRules.Fail(ctx, "maxBookingPerTimeSlotQuantity", ValidationErrorCodes.OutOfRange);
		if (!PanelRules.SmallPositive(x.MinSeatPerBookingQuantity))
			PanelRules.Fail(ctx, "minSeatPerBookingQuantity", ValidationErrorCodes.OutOfRange);
		if (!PanelRules.SmallPositive(x.MaxSeatPerBookingQuantity)
			|| x.MinSeatPerBookingQuantity is { } min && x.MaxSeatPerBookingQuantity is { } max && max < min)
			PanelRules.Fail(ctx, "maxSeatPerBookingQuantity", ValidationErrorCodes.OutOfRange);
		if (x.BookingPayment is not (PaymentNone or PaymentDeposit))
			PanelRules.Fail(ctx, "bookingPayment", ValidationErrorCodes.Invalid);
		if (!IsDepositMode(x.DepositMode))
			PanelRules.Fail(ctx, "depositMode", ValidationErrorCodes.Invalid);
		if (x.BookingPayment == PaymentDeposit)
		{
			if (x.DepositPercentage is null && x.DepositAmount is null)
				PanelRules.Fail(ctx, "depositPercentage", ValidationErrorCodes.Required);
			if (x.DepositPercentage is not null and (<= 0 or > 100))
				PanelRules.Fail(ctx, "depositPercentage", ValidationErrorCodes.OutOfRange);
			if (x.DepositAmount is { } amount && (amount <= 0 || amount > PanelRules.MaxPrice || decimal.Round(amount, 2) != amount))
				PanelRules.Fail(ctx, "depositAmount", ValidationErrorCodes.OutOfRange);
			else if (x.DepositAmount is not null && x.DepositPercentage is not null)
				PanelRules.Fail(ctx, "depositAmount", ValidationErrorCodes.Invalid);
		}
		if (x.IsOnlineBookingEnabled is null)
			PanelRules.Fail(ctx, "isOnlineBookingEnabled", ValidationErrorCodes.Invalid);

		var availabilities = x.Availabilities ?? [];
		if (availabilities.Count > MaxAvailabilities || availabilities.Any(a => a is null))
		{
			PanelRules.Fail(ctx, "availabilities", ValidationErrorCodes.Invalid);
			return;
		}
		for (var i = 0; i < availabilities.Count; i++)
		{
			var a = availabilities[i]!;
			var path = $"availabilities[{i}]";
			if (a.DateFrom is null)
				PanelRules.Fail(ctx, path + ".dateFrom", ValidationErrorCodes.Required);
			if (a.DateTo is null)
				PanelRules.Fail(ctx, path + ".dateTo", ValidationErrorCodes.Required);
			else if (a.DateFrom is { } from && DateOnly.FromDateTime(a.DateTo.Value.ToUniversalTime()) < DateOnly.FromDateTime(from.ToUniversalTime()))
				PanelRules.Fail(ctx, path + ".dateTo", ValidationErrorCodes.EndBeforeStart);
			var days = a.Days ?? [];
			if (days.Any(d => d is null || d.DayOfWeek is null or < 1 or > 7) || days.Select(d => d!.DayOfWeek).Distinct().Count() != days.Count)
			{
				PanelRules.Fail(ctx, path + ".days", ValidationErrorCodes.Invalid);
				continue;
			}
			var enabled = days.Where(d => d!.IsEnabled == true).ToList();
			if (enabled.Count == 0)
				PanelRules.Fail(ctx, path + ".days", ValidationErrorCodes.Required);
			else if (enabled.Any(d => !ValidDay(d!)))
				PanelRules.Fail(ctx, path + ".days", ValidationErrorCodes.Invalid);
		}
	}

	private static bool ValidDay(TableDayPanelDto d)
	{
		var others = d.OtherTimeSlots ?? [];
		if (others.Count + 1 > MaxSlotsPerDay || others.Any(o => o is null))
			return false;
		return new[] { (d.StartTime, d.EndTime) }.Concat(others.Select(o => (o!.StartTime, o.EndTime)))
			.All(r => PanelRules.Time(r.Item1) is { } from && PanelRules.Time(r.Item2) is { } to && to > from);
	}
}

public sealed class TableServiceCreateValidator() : TableServicePanelValidator(true, true);
public sealed class TableServiceGeneralValidator() : TableServicePanelValidator(true, false);
public sealed class TableServiceAvailabilityValidator() : TableServicePanelValidator(false, true);

/// <summary>Tabelle di Impostazioni › Servizi.</summary>
public sealed class BarServiceTableQueryValidator() : TableQueryValidator(
	[ServicePanelSortFields.ServiceName, ServicePanelSortFields.Category, ServicePanelSortFields.Price], []);
public sealed class PricedServiceTableQueryValidator() : TableQueryValidator(
	[ServicePanelSortFields.ServiceName, ServicePanelSortFields.Price], []);
public sealed class NamedServiceTableQueryValidator() : TableQueryValidator([ServicePanelSortFields.ServiceName], []);

/// <summary>Id delle eliminazioni e duplicazioni, sul campo della tab.</summary>
public abstract class ServicePanelIdsValidator : AbstractValidator<ServicePanelIdsRequest>
{
	protected ServicePanelIdsValidator(Func<ServicePanelIdsRequest, IReadOnlyList<Guid>?> ids, string field)
		=> RuleFor(x => ids(x)).BulkIds().OverridePropertyName(field);
}

public sealed class BarServiceIdsValidator() : ServicePanelIdsValidator(x => x.IdBarServices, "idBarServices");
public sealed class StandardServiceIdsValidator() : ServicePanelIdsValidator(x => x.IdStandardServices, "idStandardServices");
public sealed class HourlyServiceIdsValidator() : ServicePanelIdsValidator(x => x.IdHourlyServices, "idHourlyServices");
public sealed class AutomaticPriceIdsValidator() : ServicePanelIdsValidator(x => x.IdAutomaticPrices, "idAutomaticPrices");
public sealed class TableServiceIdsValidator() : ServicePanelIdsValidator(x => x.IdTableServices, "idTableServices");
