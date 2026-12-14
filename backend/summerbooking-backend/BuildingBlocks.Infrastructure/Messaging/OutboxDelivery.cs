using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Shared.Contracts.Events;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>Regolazioni dell'outbox (sezione <c>Outbox</c> della configurazione).</summary>
public sealed class OutboxOptions
{
	public const string Section = "Outbox";

	/// <summary>Ogni quanto il dispatcher cerca eventi da consegnare, oltre ai risvegli dei publisher.</summary>
	public TimeSpan PollInterval { get; set; } = TimeSpan.FromSeconds(5);

	/// <summary>
	/// Pausa prima che il dispatcher prenda un evento che il publisher sta consegnando da se': evita la doppia
	/// consegna e lascia al dispatcher solo i casi in cui la consegna immediata non c'e' stata.
	/// </summary>
	public TimeSpan ImmediateDeliveryGrace { get; set; } = TimeSpan.FromSeconds(30);

	/// <summary>Tentativi falliti dopo i quali l'evento si ferma (<c>failed_at</c>) e si segnala nel log.</summary>
	public int MaxAttempts { get; set; } = 10;

	/// <summary>Attesa dopo il primo errore; raddoppia a ogni tentativo fino a <see cref="MaxRetryDelay"/>.</summary>
	public TimeSpan FirstRetryDelay { get; set; } = TimeSpan.FromSeconds(15);

	public TimeSpan MaxRetryDelay { get; set; } = TimeSpan.FromHours(1);

	/// <summary>Per quanto restano in tabella gli eventi consegnati (servono a indagare, non a riconsegnare).</summary>
	public TimeSpan KeepProcessedFor { get; set; } = TimeSpan.FromDays(7);
}

/// <summary>Stato di un messaggio dopo un giro di consegna.</summary>
internal sealed record DeliveryOutcome(
	List<string> DeliveredHandlers, int Attempts, DateTime NextAttemptAt, string? LastError, DateTime? ProcessedAt, DateTime? FailedAt);

/// <summary>
/// Consegna di un evento ai suoi gestori, uno alla volta, saltando quelli che lo hanno gia' ricevuto. Un gestore che
/// fallisce non ferma gli altri: l'evento resta da riprovare solo per lui.
/// </summary>
internal sealed class OutboxDelivery
{
	private readonly OutboxOptions _options;
	private readonly ILogger<OutboxDelivery> _logger;

	public OutboxDelivery(Microsoft.Extensions.Options.IOptions<OutboxOptions> options, ILogger<OutboxDelivery> logger)
	{
		_options = options.Value;
		_logger = logger;
	}

	public async Task<DeliveryOutcome> DeliverAsync(
		IServiceProvider services, IIntegrationEvent @event, IReadOnlyCollection<string> alreadyDelivered, int attempts, DateTime now, CancellationToken ct)
	{
		var eventType = @event.GetType();
		var invoke = IntegrationEventTypes.Invoker(eventType);
		var delivered = alreadyDelivered.ToList();
		string? error = null;

		foreach (var handler in services.GetServices(IntegrationEventTypes.HandlerType(eventType)))
		{
			var name = handler!.GetType().FullName!;
			if (delivered.Contains(name))
				continue;
			try
			{
				await invoke(handler, @event, ct);
				delivered.Add(name);
			}
			catch (Exception ex) when (ex is not OperationCanceledException)
			{
				_logger.LogError(ex, "Gestore {Handler} fallito sull'evento {Event} {EventId} (tentativo {Attempt})",
					name, eventType.Name, @event.EventId, attempts + 1);
				error ??= $"{name}: {ex.GetType().Name}: {ex.Message}";
			}
		}

		if (error is null)
			return new DeliveryOutcome(delivered, attempts, now, null, now, null);

		var failedAttempts = attempts + 1;
		if (failedAttempts >= _options.MaxAttempts)
		{
			_logger.LogError("Evento {Event} {EventId} fermato dopo {Attempts} tentativi: resta in outbox con failed_at",
				eventType.Name, @event.EventId, failedAttempts);
			return new DeliveryOutcome(delivered, failedAttempts, now, Truncate(error), null, now);
		}

		return new DeliveryOutcome(delivered, failedAttempts, now + RetryDelay(failedAttempts), Truncate(error), null, null);
	}

	private TimeSpan RetryDelay(int failedAttempts)
	{
		var delay = _options.FirstRetryDelay * Math.Pow(2, failedAttempts - 1);
		return delay > _options.MaxRetryDelay ? _options.MaxRetryDelay : delay;
	}

	private static string Truncate(string error) => error.Length <= 2000 ? error : error[..2000];

	internal static Task InvokeTyped<TEvent>(object handler, IIntegrationEvent @event, CancellationToken ct) where TEvent : IIntegrationEvent
		=> ((IIntegrationEventHandler<TEvent>)handler).HandleAsync((TEvent)@event, ct);
}
