using Module.Booking.Application.Abstractions;
using Module.Booking.Domain.Entities;
using Shared.Contracts.Booking;
using Shared.Contracts.Identity;

namespace Module.Booking.Application.Services;

/// <summary><see cref="IReservationSummaries"/> per Payment: totali, residuo, cliente e postazioni di una prenotazione.</summary>
public sealed class ReservationSummaries : IReservationSummaries
{
	private readonly IReservationRepository _reservations;
	private readonly ICustomerDirectory _customers;

	public ReservationSummaries(IReservationRepository reservations, ICustomerDirectory customers)
	{
		_reservations = reservations;
		_customers = customers;
	}

	public async Task<ReservationSummary?> FindAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
		=> (await FindManyAsync(propertyId, [reservationId], ct)).FirstOrDefault();

	public async Task<IReadOnlyList<ReservationSummary>> FindManyAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default)
	{
		var found = new List<Reservation>();
		foreach (var id in reservationIds.Distinct())
			if (await _reservations.GetAsync(propertyId, id, true, ct) is { } reservation)
				found.Add(reservation);
		var customerIds = found.Where(r => r.CustomerId is not null).Select(r => r.CustomerId!.Value).Distinct().ToList();
		var customers = customerIds.Count == 0
			? new Dictionary<Guid, CustomerCard>()
			: (await _customers.ListAsync(propertyId, customerIds, ct)).ToDictionary(c => c.Id);
		return found.Select(r =>
		{
			var customer = r.CustomerId is { } c ? customers.GetValueOrDefault(c) : null;
			return new ReservationSummary(
				r.PublicId, r.PropertyId, r.BookingNumber, r.CustomerId, r.CustomerNameSnapshot ?? customer?.FullName, customer?.Email ?? r.OnlineContactEmail,
				null, r.StayFrom, r.StayTo, r.Total, r.Paid, r.BalanceDue, r.Currency, r.IsActive, !r.Lines.Any(l => l.DeletedAt is null),
				PaymentLabels.Of(r).SpotLabel);
		}).ToList();
	}
}
