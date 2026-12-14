using BuildingBlocks.Application.Validation;
using Module.Booking.Application.Abstractions;
using Module.Booking.Application.Dtos;
using Module.Booking.Application.Validators;
using Module.Booking.Domain;
using Module.Booking.Domain.Entities;
using Module.Booking.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Contracts.Identity;
using Shared.Utils;

namespace Module.Booking.Application.Services;

/// <summary>
/// Occupazione delle postazioni per la mappa (un giorno o un intervallo) con il dettaglio breve delle sue prenotazioni e
/// per il planner, disponibilità per la scelta delle postazioni e riserve senza cliente. Le postazioni e il loro disegno
/// vengono da Catalog (<c>GET /api/catalog/map</c>): qui solo chi le occupa. L'affiliato vede solo le sue postazioni.
/// </summary>
public sealed class MapService
{
	private readonly IReservationRepository _reservations;
	private readonly ISpotHoldRepository _holds;
	private readonly SpotDirectory _spots;
	private readonly ICustomerDirectory _customers;
	private readonly BookingScope _scope;
	private readonly BookingAudit _audit;
	private readonly CreateHoldsValidator _holdsValidator;
	private readonly IResaleRepository _resale;
	private readonly ReservationService _reservationService;
	private readonly IBookingCatalog _catalog;

	public MapService(
		IReservationRepository reservations, ISpotHoldRepository holds, SpotDirectory spots, ICustomerDirectory customers, BookingScope scope,
		BookingAudit audit, CreateHoldsValidator holdsValidator, IResaleRepository resale, ReservationService reservationService, IBookingCatalog catalog)
	{
		_resale = resale;
		_reservations = reservations;
		_holds = holds;
		_spots = spots;
		_customers = customers;
		_scope = scope;
		_audit = audit;
		_holdsValidator = holdsValidator;
		_reservationService = reservationService;
		_catalog = catalog;
	}

	/// <summary>
	/// Chi occupa le postazioni in un giorno (oggi se assente) o fino a <paramref name="to"/>: ogni riga e ogni riserva una
	/// volta sola, con le sue date; le postazioni libere con il primo giorno in cui saranno occupate.
	/// </summary>
	public async Task<MapDayDto> DayAsync(DateOnly? date, DateOnly? to, CancellationToken ct = default)
	{
		var (from, last) = MapRange(date, to);
		var propertyId = _scope.PropertyId;
		var visible = await _spots.VisibleIdsAsync(ct);
		var lines = await OccupyingLinesAsync(propertyId, from, last, visible, ct);

		var entered = (await _reservations.ListEntrancesAsync(propertyId, from, last, ct)).Select(e => e.BookingLineId).ToHashSet();
		var names = await NamesAsync(lines.Select(l => l.Reservation.CustomerId), ct);
		var amounts = _scope.CanSeeAmounts;
		bool Shown(DateOnly day) => day >= from && day <= last;
		var occupants = lines.Select(l => new MapOccupantDto(
			l.SpotId!.Value, SpotKinds.CodeOf(l.BookingPeriod), l.StartDate, l.EndDate, "reservation", l.Reservation.PublicId, l.PublicId, null,
			l.Reservation.BookingNumber, l.Reservation.CustomerId is { } c ? names.GetValueOrDefault(c) : null, ReservationService.PaymentStatusOf(l.Reservation),
			amounts ? l.Reservation.BalanceDue : null, l.Reservation.HasSeasonalPass, Codes.Of(l.Reservation.Channel), Shown(l.StartDate), Shown(l.EndDate),
			l.Reservation.CheckedInAt is not null, l.Reservation.CheckedOutAt is not null, entered.Contains(l.Id), l.Quantity,
			!string.IsNullOrEmpty(l.Reservation.Note))).ToList();

		foreach (var hold in await _holds.ListActiveAsync(propertyId, from, last, null, ct))
			if (visible.Contains(hold.ResourceId))
				occupants.Add(new MapOccupantDto(hold.ResourceId, SpotKinds.CodeOf(hold.BookingPeriod), hold.StartDate, hold.EndDate, "hold", null, null,
					hold.PublicId, null, null, null, null, false, null, Shown(hold.StartDate), Shown(hold.EndDate), false, false, false, 1, false));
		var ceded = (await _resale.ListInRangeAsync(propertyId, from, last, ct)).Where(o => visible.Contains(o.ResourceId) && o.SourceReservation.DeletedAt is null)
			.OrderBy(o => o.OfferDate)
			.Select(o => new MapReleasedDto(o.ResourceId, o.OfferDate, o.PublicId, SpotKinds.CodeOf(o.OfferedPeriod),
				o.Origin == ResaleOrigin.Absence ? ReleaseKinds.Absence : ReleaseKinds.Sharing, Codes.Of(o.OfferState), o.SourceReservation.PublicId,
				o.SourceReservation.BookingNumber)).ToList();
		return new MapDayDto(from, last, occupants, ceded, await FreeSpotsAsync(propertyId, lines, visible, last, ct));
	}

	/// <summary>
	/// Il dettaglio breve delle prenotazioni che la mappa degli stessi giorni nomina, una voce per prenotazione: si ricava
	/// dal dettaglio completo, letto in blocco, così i valori sono gli stessi di <c>GET /reservations/{id}</c>.
	/// </summary>
	public async Task<IReadOnlyList<MapReservationDto>> ReservationsAsync(DateOnly? date, DateOnly? to, CancellationToken ct = default)
	{
		var (from, last) = MapRange(date, to);
		var propertyId = _scope.PropertyId;
		var lines = await OccupyingLinesAsync(propertyId, from, last, await _spots.VisibleIdsAsync(ct), ct);
		var ids = lines.Select(l => l.Reservation.PublicId).Distinct().ToList();
		if (ids.Count == 0)
			return [];

		var reservations = (await _reservations.GetManyAsync(propertyId, ids, false, ct))
			.OrderBy(r => r.StayFrom).ThenBy(r => r.BookingNumber).ToList();
		var details = await _reservationService.ToDtosAsync(reservations, ct);
		var partnerIds = details.SelectMany(d => d.Lines).Where(l => l.AgreementPartnerId is not null).Select(l => l.AgreementPartnerId!.Value)
			.Distinct().ToList();
		// le convenzioni eliminate mancano: il nome è null, come nella tabella delle prenotazioni
		IReadOnlyDictionary<Guid, string> partners = partnerIds.Count == 0
			? new Dictionary<Guid, string>()
			: await _catalog.ListAgreementPartnerNamesAsync(propertyId, partnerIds, ct);
		return details.Select(d => ToMapDto(d, partners)).ToList();
	}

	private static MapReservationDto ToMapDto(ReservationDto d, IReadOnlyDictionary<Guid, string> partners)
		=> new(
			d.Id, d.Customer is { } customer ? new MapReservationCustomerDto(customer.Id, customer.FullName) : null, d.PaymentStatus,
			d.Amounts is { } a ? new MapReservationAmountsDto(a.Total, a.Deposit, a.BalanceDue) : null,
			d.Note, d.NoteUpdatedAt, d.NoteUpdatedByName, d.CustomerTags,
			d.Lines.Select(l => new MapReservationLineDto(
				l.Id, l.SpotId, l.SpotLabel, l.SectorName, l.From, l.To, l.PackageName, l.Amount, l.AgreementPartnerId,
				l.AgreementPartnerId is { } partner ? partners.GetValueOrDefault(partner) : null,
				l.Additionals.Select(x => new MapReservationAdditionalDto(x.Name, x.Quantity, x.Amount)).ToList())).ToList(),
			d.Services.Select(s => new MapReservationServiceDto(s.Id, s.Kind, s.Name, s.Quantity, s.Date, s.SlotStart, s.SlotEnd, s.Amount)).ToList(),
			d.Group);

	/// <summary>Primo e ultimo giorno della mappa: un giorno solo (oggi se manca) o un intervallo, con lo stesso massimo del planner.</summary>
	private (DateOnly From, DateOnly To) MapRange(DateOnly? date, DateOnly? to)
	{
		var from = date ?? _scope.Today;
		var last = to ?? from;
		EnsureRange(from, last);
		return (from, last);
	}

	private static void EnsureRange(DateOnly from, DateOnly to)
	{
		if (to < from || to.DayNumber - from.DayNumber >= BookingRules.MaxPlannerDays)
			throw DomainException.Unprocessable(ValidationErrorCodes.OutOfRange, new Dictionary<string, object?> { ["maxDays"] = BookingRules.MaxPlannerDays });
	}

	/// <summary>
	/// Righe sulle postazioni visibili che occupano almeno un giorno dell'intervallo. I giorni liberati da un check-out
	/// anticipato o ceduti sono di nuovo liberi: una riga liberata in tutti i suoi giorni dell'intervallo non c'è.
	/// </summary>
	private async Task<List<BookingLine>> OccupyingLinesAsync(Guid propertyId, DateOnly from, DateOnly to, IReadOnlySet<Guid> visible, CancellationToken ct)
	{
		var lines = (await _reservations.ListLinesAsync(propertyId, from, to, ct)).Where(l => l.SpotId is { } s && visible.Contains(s)).ToList();
		var released = (await _reservations.ListReleasedLineDaysAsync(propertyId, lines.Select(l => l.Id).ToList(), from, to, ct))
			.GroupBy(d => d.LineId).ToDictionary(g => g.Key, g => g.Select(d => d.Day).ToHashSet());
		return lines.Where(l => !released.TryGetValue(l.Id, out var days) || HasDayLeft(l, from, to, days)).ToList();
	}

	private static bool HasDayLeft(BookingLine line, DateOnly from, DateOnly to, HashSet<DateOnly> released)
	{
		var end = line.EndDate < to ? line.EndDate : to;
		for (var day = line.StartDate > from ? line.StartDate : from; day <= end; day = day.AddDays(1))
			if (!released.Contains(day))
				return true;
		return false;
	}

	/// <summary>
	/// Postazioni prenotabili senza righe nei giorni mostrati, con il primo giorno occupato da una prenotazione dopo l'ultimo:
	/// la mappa lo scrive sotto la postazione libera. Le aree no: hanno posti, non un occupante.
	/// </summary>
	private async Task<IReadOnlyList<MapFreeSpotDto>> FreeSpotsAsync(
		Guid propertyId, IReadOnlyList<BookingLine> lines, IReadOnlySet<Guid> visible, DateOnly last, CancellationToken ct)
	{
		var busy = lines.Select(l => l.SpotId!.Value).ToHashSet();
		var free = (await _spots.AllAsync(ct)).Values.Where(s => s.IsBookable && !s.IsArea && visible.Contains(s.Id) && !busy.Contains(s.Id))
			.Select(s => s.Id).ToList();
		var next = await _reservations.NextReservedDaysAsync(propertyId, free, last, ct);
		return free.Select(id => new MapFreeSpotDto(id, next.TryGetValue(id, out var day) ? day : (DateOnly?)null)).ToList();
	}

	/// <summary>Righe e riserve nell'intervallo, al massimo 62 giorni.</summary>
	public async Task<PlannerDto> PlannerAsync(DateOnly from, DateOnly to, CancellationToken ct = default)
	{
		EnsureRange(from, to);
		var propertyId = _scope.PropertyId;
		var visible = await _spots.VisibleIdsAsync(ct);
		var lines = (await _reservations.ListLinesAsync(propertyId, from, to, ct)).Where(l => l.SpotId is { } s && visible.Contains(s)).ToList();
		var names = await NamesAsync(lines.Select(l => l.Reservation.CustomerId), ct);
		var holds = (await _holds.ListActiveAsync(propertyId, from, to, null, ct)).Where(h => visible.Contains(h.ResourceId))
			.Select(h => new PlannerHoldDto(h.PublicId, h.ResourceId, h.StartDate, h.EndDate, SpotKinds.CodeOf(h.BookingPeriod))).ToList();
		return new PlannerDto(from, to, lines.Select(l => new PlannerLineDto(
			l.PublicId, l.Reservation.PublicId, l.SpotId, l.StartDate, l.EndDate, SpotKinds.CodeOf(l.BookingPeriod), l.Reservation.BookingNumber,
			l.Reservation.CustomerId is { } c ? names.GetValueOrDefault(c) : null, Codes.Of(l.Reservation.Status),
			ReservationService.PaymentStatusOf(l.Reservation), l.Reservation.HasSeasonalPass, l.Quantity)).ToList(), holds);
	}

	/// <summary>
	/// Disponibilità delle postazioni nell'intervallo (per la scelta in «Prenota»): libera se nessuno la occupa; una
	/// postazione occupata solo da riserve si può prenotare comunque (la riserva si toglie).
	/// </summary>
	public async Task<IReadOnlyList<SpotAvailabilityDto>> AvailabilityAsync(DateOnly from, DateOnly to, string? dayPart, Guid? excludeReservationId, CancellationToken ct = default)
	{
		if (to < from || to.DayNumber - from.DayNumber >= BookingRules.MaxDays)
			throw DomainException.Unprocessable(ValidationErrorCodes.OutOfRange, new Dictionary<string, object?> { ["maxDays"] = BookingRules.MaxDays });
		var period = SpotKinds.ParsePeriod(dayPart);
		var propertyId = _scope.PropertyId;
		var spots = (await _spots.AllAsync(ct)).Values.Where(s => s.IsBookable).ToList();
		var visible = await _spots.VisibleIdsAsync(ct);
		spots = spots.Where(s => visible.Contains(s.Id)).ToList();
		var own = new HashSet<long>();
		if (excludeReservationId is { } exclude && await _reservations.GetAsync(propertyId, exclude, false, ct) is { } reservation)
			own = reservation.Lines.Select(l => l.Id).ToHashSet();
		var occupied = (await _reservations.ListOccupiedAsync(propertyId, spots.Select(s => s.Id).ToList(), from, to, ct))
			.Where(o => SpotKinds.Overlaps(o.Period, period) && !(o.Source == ConsumptionSource.ReservationLine && o.SourceId is { } id && own.Contains(id)))
			.GroupBy(o => o.SpotId).ToDictionary(g => g.Key, g => g.ToList());

		var result = new List<SpotAvailabilityDto>();
		foreach (var spot in spots)
		{
			var busy = occupied.GetValueOrDefault(spot.Id) ?? [];
			if (spot.IsArea)
			{
				var full = busy.GroupBy(o => o.Day).Where(g => !SpotKinds.AreaHasRoom(spot, g.Sum(o => o.Quantity), 1)).Select(g => g.Key).Order().ToList();
				result.Add(new SpotAvailabilityDto(spot.Id, full.Count == 0 ? AvailabilityStatuses.Free : AvailabilityStatuses.Occupied, full));
				continue;
			}
			if (!SpotKinds.IsExclusive(SpotKinds.ResourceTypeOf(spot.SpotType)))
			{
				result.Add(new SpotAvailabilityDto(spot.Id, AvailabilityStatuses.Free, []));
				continue;
			}
			var days = busy.Select(o => o.Day).Distinct().Order().ToList();
			var status = days.Count == 0 ? AvailabilityStatuses.Free
				: busy.All(o => o.Source == ConsumptionSource.ManualHold) ? AvailabilityStatuses.Held : AvailabilityStatuses.Occupied;
			result.Add(new SpotAvailabilityDto(spot.Id, status, days));
		}
		return result;
	}

	/// <summary>
	/// Riserva di una o più postazioni libere, senza cliente e senza scadenza: tutte con le stesse date, oppure ognuna con
	/// il suo periodo (ricerca smart).
	/// </summary>
	public async Task<IReadOnlyList<HoldDto>> CreateHoldsAsync(CreateHoldsRequest request, CancellationToken ct = default)
	{
		_holdsValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		var period = SpotKinds.ParsePeriod(request.DayPart);
		var segments = request.Segments is { Count: > 0 } given
			? given.ToList()
			: request.SpotIds!.Distinct().Select(id => new HoldSegmentInput(id, request.From, request.To)).ToList();

		var holds = new List<(BookableSpot Spot, SpotHold Hold)>();
		var conflicts = new List<object>();
		foreach (var segment in segments)
		{
			var spot = await _spots.RequireBookableAsync(segment.SpotId, ct);
			var busy = (await _reservations.ListOccupiedAsync(propertyId, [spot.Id], segment.From, segment.To, ct))
				.Where(o => SpotKinds.Overlaps(o.Period, period));
			conflicts.AddRange(busy.Select(o => new { spotId = o.SpotId, day = o.Day }));
			if (holds.Any(h => h.Spot.Id == spot.Id && h.Hold.StartDate <= segment.To && h.Hold.EndDate >= segment.From))
				throw DomainException.Unprocessable(ValidationErrorCodes.Invalid, new Dictionary<string, object?> { ["field"] = "segments", ["spotId"] = spot.Id });
			holds.Add((spot, SpotHold.CreateOperational(propertyId, spot.Id, spot.Label, segment.From, segment.To, period, _scope.UserId)));
		}
		if (conflicts.Count > 0)
			throw DomainException.Conflict(BookingErrors.SpotUnavailable, new Dictionary<string, object?> { ["conflicts"] = conflicts.Take(50).ToList() });

		await using var tx = await _reservations.BeginTransactionAsync(ct);
		foreach (var (_, hold) in holds)
			_holds.Add(hold);
		await _reservations.SaveChangesAsync(ct);
		_reservations.AddConsumptions(holds.SelectMany(h => h.Hold.EachDay().Select(d => ResourceConsumption.ForHold(h.Hold, SpotKinds.ResourceTypeOf(h.Spot.SpotType), d))));
		await _reservations.SaveChangesAsync(ct);
		await tx.CommitAsync(ct);

		foreach (var (spot, hold) in holds)
			await _audit.RecordAsync(AuditActionCodes.Booking.SpotHoldCreated, propertyId, AuditActionCodes.Booking.Targets.SpotHold, hold.PublicId,
				new Dictionary<string, object?> { ["from"] = hold.StartDate, ["to"] = hold.EndDate }, spotLabel: spot.Label, ct: ct);
		return holds.Select(h => ToDto(h.Hold)).ToList();
	}

	public async Task RemoveHoldAsync(Guid id, CancellationToken ct = default)
	{
		var hold = await _holds.GetAsync(_scope.PropertyId, id, ct);
		if (hold is null || !hold.IsActive)
			throw DomainException.NotFound(BookingErrors.HoldNotFound);
		// togliere una riserva libera la postazione: chi gestisce solo alcune postazioni può togliere solo le riserve su quelle
		if (await _spots.RestrictedSpotIdsAsync(ct) is { } allowed && !allowed.Contains(hold.ResourceId))
			throw DomainException.NotFound(BookingErrors.HoldNotFound);
		foreach (var consumption in await _holds.ListConsumptionsAsync([hold.Id], ct))
			consumption.Release();
		hold.Release(_scope.UserId, _scope.UtcNow);
		await _reservations.SaveChangesAsync(ct);
		await _audit.RecordAsync(AuditActionCodes.Booking.SpotHoldRemoved, hold.PropertyId, AuditActionCodes.Booking.Targets.SpotHold, hold.PublicId,
			new Dictionary<string, object?> { ["from"] = hold.StartDate, ["to"] = hold.EndDate }, spotLabel: hold.SpotLabelSnapshot, ct: ct);
	}

	private static HoldDto ToDto(SpotHold h)
		=> new(h.PublicId, h.ResourceId, h.SpotLabelSnapshot, h.StartDate, h.EndDate, SpotKinds.CodeOf(h.BookingPeriod), h.CreatedAt, h.CreatedByUserId);

	private async Task<Dictionary<Guid, string?>> NamesAsync(IEnumerable<Guid?> ids, CancellationToken ct)
	{
		var list = ids.Where(i => i is not null).Select(i => i!.Value).Distinct().ToList();
		return list.Count == 0 || !_scope.CanSeeCustomerNames ? [] : (await _customers.ListAsync(_scope.PropertyId, list, ct)).ToDictionary(c => c.Id, c => c.FullName);
	}
}
