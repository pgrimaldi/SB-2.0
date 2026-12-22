using Module.Booking.Application.Abstractions;
using Shared.Contracts.Catalog;
using Shared.Contracts.Events;
using Shared.Contracts.Identity;

namespace Module.Booking.Application.Services;

/// <summary>Il nome di un cliente è cambiato in Identity: si aggiorna la copia nelle sue prenotazioni.</summary>
public sealed class CustomerRenamedHandler : IIntegrationEventHandler<CustomerRenamed>
{
	private readonly IReservationRepository _reservations;

	public CustomerRenamedHandler(IReservationRepository reservations) => _reservations = reservations;

	public Task HandleAsync(CustomerRenamed @event, CancellationToken ct = default)
		=> _reservations.RenameCustomerAsync(@event.PropertyId, @event.CustomerId, @event.FullName, ct);
}

/// <summary>Il nome di una convenzione è cambiato in Catalog: si aggiorna la copia nelle prenotazioni (una convenzione eliminata tiene il suo).</summary>
public sealed class AgreementPartnerRenamedHandler : IIntegrationEventHandler<AgreementPartnerRenamed>
{
	private readonly IReservationRepository _reservations;

	public AgreementPartnerRenamedHandler(IReservationRepository reservations) => _reservations = reservations;

	public Task HandleAsync(AgreementPartnerRenamed @event, CancellationToken ct = default)
		=> _reservations.RenameAgreementAsync(@event.PropertyId, @event.PartnerId, @event.Name, ct);
}
