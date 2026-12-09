using Module.Catalog.Domain.Enums;
using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Periodo di validità di uno sconto, con i suoi giorni della settimana e le sue fasce orarie. Entità figlia
/// dell'aggregate <see cref="Discount"/>; i periodi dello stesso sconto non si sovrappongono.
/// </summary>
public sealed class DiscountDateRange : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long DiscountId { get; private set; }
	public DateOnly StartsOn { get; private set; }
	public DateOnly EndsOn { get; private set; }
	/// <summary>Giorni di validità nel periodo; vuoto = tutti.</summary>
	public Weekday[] Weekdays { get; private set; } = [];
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	/// <summary>Fasce orarie del periodo; nessuna = tutto il giorno.</summary>
	public ICollection<DiscountPeriodTimeRange> TimeRanges { get; private set; } = new List<DiscountPeriodTimeRange>();

	private DiscountDateRange() { }

	internal static DiscountDateRange Create(DiscountWindow w)
	{
		var days = w.Weekdays.Distinct().Order().ToArray();
		var range = new DiscountDateRange { StartsOn = w.StartsOn, EndsOn = w.EndsOn, Weekdays = days.Length == 7 ? [] : days };
		foreach (var (from, to) in w.TimeRanges.OrderBy(r => r.From).ThenBy(r => r.To))
			range.TimeRanges.Add(DiscountPeriodTimeRange.Create(from, to));
		return range;
	}

	public bool Contains(DateOnly day) => StartsOn <= day && day <= EndsOn;

	public bool AllowsDay(Weekday weekday) => Weekdays.Length == 0 || Weekdays.Contains(weekday);

	public bool AllowsTime(TimeOnly time) => TimeRanges.Count == 0 || TimeRanges.Any(t => t.From <= time && time < t.To);

	public DiscountWindow ToWindow() => new(StartsOn, EndsOn, Weekdays, TimeRanges.Select(t => (t.From, t.To)).ToList());
}

/// <summary>Dati di un periodo di validità di uno sconto. Nessun giorno = tutti; nessuna fascia = tutto il giorno.</summary>
public sealed record DiscountWindow(
	DateOnly StartsOn, DateOnly EndsOn, IReadOnlyList<Weekday> Weekdays, IReadOnlyList<(TimeOnly From, TimeOnly To)> TimeRanges)
{
	/// <summary>Posizioni dei primi due periodi con almeno un giorno in comune, nell'ordine dato; null se non ce ne sono.</summary>
	public static (int First, int Second)? FirstOverlap(IReadOnlyList<DiscountWindow> windows)
	{
		for (var i = 0; i < windows.Count; i++)
			for (var j = i + 1; j < windows.Count; j++)
				if (windows[i].StartsOn <= windows[j].EndsOn && windows[j].StartsOn <= windows[i].EndsOn)
					return (i, j);
		return null;
	}
}
