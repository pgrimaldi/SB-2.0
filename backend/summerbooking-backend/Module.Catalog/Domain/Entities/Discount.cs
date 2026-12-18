using Module.Catalog.Domain.Enums;
using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Voucher/codice sconto configurato da uno stabilimento. Aggregate root del cluster voucher: radice dei periodi di
/// validità (<see cref="DiscountDateRange"/>, ognuno con i suoi giorni e le sue fasce) e delle restrizioni di settore
/// (<see cref="DiscountSector"/>). Giorni e fasce dello sconto (<see cref="Weekdays"/>, <see cref="TimeRanges"/>) valgono
/// solo quando non ha periodi.
/// </summary>
public sealed class Discount : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long PropertyId { get; private set; }
	public Property? Property { get; private set; }
	public string Code { get; private set; } = null!;
	public string? Name { get; private set; }
	public DiscountType Type { get; private set; }
	public decimal Value { get; private set; }
	public DiscountScope Scope { get; private set; }
	public List<DiscountServiceCategory> AppliesToServiceCategories { get; private set; } = new();
	public DiscountApplicableChannel ApplicableChannel { get; private set; }
	/// <summary>true = si applica digitando il codice; false = automatico nei periodi, giorni e fasce di validità.</summary>
	public bool RequiresCode { get; private set; }
	/// <summary>Giorni di validità di uno sconto senza periodi; vuoto = tutti.</summary>
	public Weekday[] Weekdays { get; private set; } = [];
	public int? MaxUses { get; private set; }
	public int UsedCount { get; private set; }
	public bool IsActive { get; private set; }
	/// <summary>Voucher dato al posto del rimborso: la prenotazione eliminata da cui nasce.</summary>
	public Guid? IssuedForReservationId { get; private set; }
	public Guid? CreatedByUserId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<DiscountDateRange> ValidityWindows { get; private set; } = new List<DiscountDateRange>();
	public ICollection<DiscountSector> RestrictedSectors { get; private set; } = new List<DiscountSector>();
	/// <summary>Fasce orarie di uno sconto senza periodi.</summary>
	public ICollection<DiscountTimeRange> TimeRanges { get; private set; } = new List<DiscountTimeRange>();

	private Discount() { }

	public const int CodeMaxLength = 60;
	public const int NameMaxLength = 120;
	public const int MaxWindows = 50;
	public const int MaxTimeRanges = 20;

	public static Discount Create(long propertyId, Guid? createdBy) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = propertyId,
		CreatedByUserId = createdBy,
	};

	/// <summary>
	/// Voucher dato al cliente al posto del rimborso quando il gestore elimina una prenotazione pagata: importo fisso, un
	/// solo utilizzo, con il codice, dal gestionale e online, per le prenotazioni con i giorni fra <paramref name="validFrom"/>
	/// e <paramref name="validUntil"/>.
	/// </summary>
	public static Discount IssueForCancellation(
		long propertyId, Guid reservationId, string code, string name, decimal amount, DateOnly validFrom, DateOnly validUntil, Guid? createdBy)
	{
		if (amount <= 0)
			throw new ArgumentException("Importo del voucher non valido.", nameof(amount));
		if (validUntil < validFrom)
			throw new ArgumentException("Validità del voucher non valida.", nameof(validUntil));
		var voucher = Create(propertyId, createdBy);
		voucher.Code = code;
		voucher.Name = name.Length > NameMaxLength ? name[..NameMaxLength] : name;
		voucher.RequiresCode = true;
		voucher.Type = DiscountType.Fixed;
		voucher.Value = amount;
		voucher.Scope = DiscountScope.All;
		voucher.ApplicableChannel = DiscountApplicableChannel.ManagerAndOnline;
		voucher.MaxUses = 1;
		voucher.IsActive = true;
		voucher.IssuedForReservationId = reservationId;
		voucher.ValidityWindows.Add(DiscountDateRange.Create(new DiscountWindow(validFrom, validUntil, [], [])));
		return voucher;
	}

	public void Update(DiscountData d)
	{
		if (d.Type == DiscountType.Percentage && d.Value is <= 0 or > 100 || d.Type == DiscountType.Fixed && d.Value <= 0)
			throw new ArgumentException("Valore dello sconto non valido.", nameof(d));
		if (d.MaxUses is not null && d.MaxUses < UsedCount)
			throw new ArgumentException("Massimo inferiore agli utilizzi già fatti.", nameof(d));
		Code = d.Code.Trim();
		Name = string.IsNullOrWhiteSpace(d.Name) ? null : d.Name.Trim();
		RequiresCode = d.RequiresCode;
		Type = d.Type;
		Value = d.Value;
		Scope = d.Scope;
		AppliesToServiceCategories = d.Scope == DiscountScope.All ? [] : d.ServiceCategories.Distinct().Order().ToList();
		ApplicableChannel = d.Channel;
		MaxUses = d.MaxUses;
		IsActive = d.IsActive;
		Weekdays = d.Weekdays.Distinct().Order().ToArray();
	}

	/// <summary>
	/// Sostituisce i periodi. Con almeno un periodo giorni e fasce stanno solo nei periodi: quelli dello sconto si
	/// svuotano. Senza periodi restano quelli dello sconto.
	/// </summary>
	public void ReplaceWindows(IEnumerable<DiscountWindow> windows)
	{
		var list = windows.OrderBy(w => w.StartsOn).ThenBy(w => w.EndsOn).ToList();
		if (DiscountWindow.FirstOverlap(list) is not null)
			throw new ArgumentException("Periodi sovrapposti.", nameof(windows));
		ValidityWindows.Clear();
		foreach (var window in list)
			ValidityWindows.Add(DiscountDateRange.Create(window));
		if (list.Count > 0)
		{
			Weekdays = [];
			TimeRanges.Clear();
		}
	}

	public void SetSectors(IReadOnlyCollection<long> sectorIds)
	{
		foreach (var removed in RestrictedSectors.Where(s => !sectorIds.Contains(s.SectorId)).ToList())
			RestrictedSectors.Remove(removed);
		foreach (var added in sectorIds.Where(id => RestrictedSectors.All(s => s.SectorId != id)))
			RestrictedSectors.Add(DiscountSector.Create(added));
	}

	public void ReplaceTimeRanges(IEnumerable<(TimeOnly From, TimeOnly To)> ranges)
	{
		TimeRanges.Clear();
		foreach (var (from, to) in ranges)
			TimeRanges.Add(DiscountTimeRange.Create(from, to));
	}

	/// <summary>Copia con un altro codice e nome: spenta e mai usata, con tutto il resto uguale.</summary>
	public Discount CopyAs(string code, string? name, Guid? createdBy)
	{
		var copy = Create(PropertyId, createdBy);
		copy.Code = code;
		copy.Name = name;
		copy.Type = Type;
		copy.Value = Value;
		copy.Scope = Scope;
		copy.AppliesToServiceCategories = [.. AppliesToServiceCategories];
		copy.ApplicableChannel = ApplicableChannel;
		copy.RequiresCode = RequiresCode;
		copy.Weekdays = [.. Weekdays];
		copy.MaxUses = MaxUses;
		copy.IsActive = false;
		foreach (var window in ValidityWindows.OrderBy(w => w.StartsOn))
			copy.ValidityWindows.Add(DiscountDateRange.Create(window.ToWindow()));
		foreach (var sector in RestrictedSectors)
			copy.RestrictedSectors.Add(DiscountSector.Create(sector.SectorId));
		foreach (var range in TimeRanges.OrderBy(t => t.From))
			copy.TimeRanges.Add(DiscountTimeRange.Create(range.From, range.To));
		return copy;
	}
}
