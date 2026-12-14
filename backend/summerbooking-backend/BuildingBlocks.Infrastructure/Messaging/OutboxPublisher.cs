using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Shared.Contracts.Audit;
using Shared.Contracts.Events;
using Shared.Infrastructure;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>
/// Publisher degli eventi fra moduli con outbox: l'evento si scrive nella tabella <c>outbox_messages</c> di un modulo
/// prima di essere consegnato, quindi non si perde se il processo cade o se un gestore fallisce.
/// </summary>
/// <remarks>
/// <para>In quale outbox e quando si consegna dipende da dove si trova l'azione che lo genera:</para>
/// <list type="bullet">
/// <item><b>Dentro una transazione aperta</b>, o <b>prima del salvataggio</b>, del modulo che pubblica (il suo contesto
/// e' in transazione o ha modifiche in sospeso): l'evento entra in quel contesto e si salva con l'azione, nello stesso
/// commit. Lo consegna il dispatcher, svegliato subito; se l'azione non si salva, l'evento non esiste.</item>
/// <item><b>Dopo il salvataggio</b> (il caso piu' comune): l'evento si salva da solo nell'outbox del modulo e si
/// consegna subito, nella stessa richiesta, come prima dell'outbox. Se un gestore fallisce, l'evento resta da
/// riprovare per lui.</item>
/// </list>
/// <para>Il modulo che pubblica e' quello del namespace del contratto (<c>Shared.Contracts.&lt;Modulo&gt;</c>), o il
/// modulo della voce per l'audit. Il chiamante non cambia: per avere l'atomicita' basta pubblicare prima di salvare o
/// dentro la propria transazione.</para>
/// </remarks>
internal sealed class OutboxPublisher : IIntegrationEventPublisher, IDisposable, IAsyncDisposable
{
	private readonly IServiceProvider _services;
	private readonly OutboxDelivery _delivery;
	private readonly OutboxSignal _signal;
	private readonly IDateTimeProvider _clock;
	private readonly OutboxOptions _options;
	private readonly ILogger<OutboxPublisher> _logger;
	private readonly List<(DbContext Context, OutboxMessage Message)> _enlisted = [];
	private IReadOnlyList<IOutboxStore>? _stores;

	public OutboxPublisher(
		IServiceProvider services, OutboxDelivery delivery, OutboxSignal signal, IDateTimeProvider clock, IOptions<OutboxOptions> options,
		ILogger<OutboxPublisher> logger)
	{
		_services = services;
		_delivery = delivery;
		_signal = signal;
		_clock = clock;
		_options = options.Value;
		_logger = logger;
	}

	public async Task PublishAsync<TEvent>(TEvent @event, CancellationToken ct = default) where TEvent : IIntegrationEvent
	{
		var stores = _stores ??= _services.GetServices<IOutboxStore>().ToList();
		var now = _clock.UtcNow;
		var name = IntegrationEventTypes.NameOf(@event.GetType());
		var payload = IntegrationEventTypes.Serialize(@event);

		if (stores.Count == 0)
		{
			// Host senza moduli con outbox (strumenti, test): consegna diretta, come prima dell'outbox.
			await _delivery.DeliverAsync(_services, @event, [], 0, now, ct);
			return;
		}

		// L'evento si lega all'azione del modulo che lo pubblica, mai alla transazione di un altro modulo: Payment che
		// pubblica dentro una transazione aperta da Booking ha gia' salvato per conto suo, e il suo evento non deve
		// sparire con un rollback di Booking ne' aspettarne il commit.
		var owner = OwnerSchema(@event);
		var ownerContext = stores.FirstOrDefault(s => string.Equals(s.Schema, owner, StringComparison.OrdinalIgnoreCase))?.Context;
		var withAction = ownerContext is not null
			? (ownerContext.InTransaction() || ownerContext.HasPendingChanges() ? ownerContext : null)
			: stores.Select(s => s.Context).FirstOrDefault(c => c.InTransaction())
				?? stores.Select(s => s.Context).FirstOrDefault(c => c.HasPendingChanges());
		if (withAction is not null)
		{
			var message = OutboxMessage.Create(@event.EventId, name, payload, @event.OccurredAt, now, now);
			withAction.Outbox().Add(message);
			_enlisted.Add((withAction, message));
			_signal.Notify();
			return;
		}

		// Azione gia' salvata: l'evento si salva da solo nell'outbox del modulo che lo pubblica (se il modulo non si
		// riconosce, in quella del contesto usato dalla richiesta) e si consegna subito, nella stessa richiesta.
		var context = ownerContext
			?? stores.Select(s => s.Context).FirstOrDefault(c => c.HasTrackedEntities())
			?? stores[0].Context;
		var saved = OutboxMessage.Create(@event.EventId, name, payload, @event.OccurredAt, now, now + _options.ImmediateDeliveryGrace);
		context.Outbox().Add(saved);
		await context.SaveChangesAsync(ct);
		context.Entry(saved).State = EntityState.Detached;

		var outcome = await _delivery.DeliverAsync(_services, @event, [], 0, now, ct);
		await context.RecordOutcomeAsync(saved.Id, outcome, ct);
		if (outcome.ProcessedAt is null)
			_signal.Notify();
	}

	/// <summary>
	/// Schema del modulo che pubblica: per l'audit il modulo della voce, per gli altri eventi il namespace del
	/// contratto (<c>Shared.Contracts.&lt;Modulo&gt;</c>).
	/// </summary>
	private static string? OwnerSchema(IIntegrationEvent @event)
	{
		if (@event is AuditEntryRecorded audit)
			return audit.SourceModule;
		var parts = @event.GetType().Namespace?.Split('.');
		return parts is { Length: >= 3 } && parts[0] == "Shared" && parts[1] == "Contracts" ? parts[2] : null;
	}

	/// <summary>
	/// Un evento pubblicato prima del salvataggio che a fine richiesta non e' stato salvato: o l'azione e' fallita
	/// (giusto cosi', l'evento non deve partire) o il chiamante non ha salvato (difetto da correggere).
	/// </summary>
	public ValueTask DisposeAsync()
	{
		Dispose();
		return ValueTask.CompletedTask;
	}

	/// <summary>Anche sincrono: chi chiude lo scope con <c>using</c> e non <c>await using</c> non deve fallire.</summary>
	public void Dispose()
	{
		foreach (var (context, message) in _enlisted)
		{
			try
			{
				if (context.Entry(message).State == EntityState.Added)
					_logger.LogWarning("Evento {EventType} {EventId} pubblicato ma mai salvato: l'azione non si e' salvata", message.EventType, message.Id);
			}
			catch (ObjectDisposedException)
			{
				// Contesto gia' chiuso dallo scope: lo stato non si puo' piu' leggere.
			}
		}
		_enlisted.Clear();
	}
}

/// <summary>Risveglio del dispatcher quando un evento e' stato messo in coda: non aspetta il giro successivo.</summary>
internal sealed class OutboxSignal
{
	private readonly SemaphoreSlim _signal = new(0, 1);

	public void Notify()
	{
		if (_signal.CurrentCount == 0)
		{
			try
			{
				_signal.Release();
			}
			catch (SemaphoreFullException)
			{
				// Un altro publisher lo ha gia' svegliato.
			}
		}
	}

	public Task<bool> WaitAsync(TimeSpan timeout, CancellationToken ct) => _signal.WaitAsync(timeout, ct);
}
