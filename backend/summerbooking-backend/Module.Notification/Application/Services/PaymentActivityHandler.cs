using Shared.Contracts.Events;
using Shared.Contracts.Payment;

namespace Module.Notification.Application.Services;

/// <summary>
/// Avvisi di Payment per la campanella del gestionale (scadenziario), ai ruoli indicati nell'evento: da fare insieme a
/// <see cref="BookingActivityHandler"/>, quando Notification avrà le notifiche in-app. Oggi l'evento arriva e non produce nulla.
/// </summary>
public sealed class PaymentActivityHandler : IIntegrationEventHandler<PaymentActivity>
{
	public Task HandleAsync(PaymentActivity @event, CancellationToken ct = default) => Task.CompletedTask;
}
