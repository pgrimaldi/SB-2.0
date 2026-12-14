using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Shared.Infrastructure;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>
/// Consegna gli eventi dell'outbox che la richiesta non ha consegnato da se': quelli salvati con l'azione (dentro una
/// transazione o prima del salvataggio) e quelli con un gestore fallito, da riprovare. Gira a intervalli e quando un
/// publisher lo sveglia; con piu' istanze lavora solo quella che prende il lock.
/// </summary>
/// <remarks>
/// La consegna avviene in uno scope senza richiesta: un gestore che legge l'utente corrente qui non lo trova (per
/// esempio la voce di audit di un gestore risulta senza operatore).
/// </remarks>
internal sealed class OutboxDispatcher : BackgroundService
{
	private const string LockName = "outbox.dispatcher";
	private const int BatchSize = 50;

	/// <summary>Attesa dopo un risveglio: lascia il tempo al commit dell'azione che ha messo l'evento in coda.</summary>
	private static readonly TimeSpan CommitDelay = TimeSpan.FromMilliseconds(150);

	private static readonly TimeSpan PurgeEvery = TimeSpan.FromHours(1);

	private readonly IServiceScopeFactory _scopes;
	private readonly OutboxSignal _signal;
	private readonly IDateTimeProvider _clock;
	private readonly OutboxOptions _options;
	private readonly ILogger<OutboxDispatcher> _logger;
	private DateTime _lastPurge = DateTime.MinValue;

	public OutboxDispatcher(
		IServiceScopeFactory scopes, OutboxSignal signal, IDateTimeProvider clock, IOptions<OutboxOptions> options, ILogger<OutboxDispatcher> logger)
	{
		_scopes = scopes;
		_signal = signal;
		_clock = clock;
		_options = options.Value;
		_logger = logger;
	}

	protected override async Task ExecuteAsync(CancellationToken stoppingToken)
	{
		while (!stoppingToken.IsCancellationRequested)
		{
			if (await _signal.WaitAsync(_options.PollInterval, stoppingToken))
				await Task.Delay(CommitDelay, stoppingToken);

			try
			{
				await RunOnceAsync(stoppingToken);
			}
			catch (Exception ex) when (ex is not OperationCanceledException)
			{
				_logger.LogError(ex, "Giro del dispatcher dell'outbox non riuscito");
			}
		}
	}

	private async Task RunOnceAsync(CancellationToken ct)
	{
		await using var lockScope = _scopes.CreateAsyncScope();
		var schemas = lockScope.ServiceProvider.GetServices<IOutboxStore>().ToList();
		if (schemas.Count == 0)
			return;

		await using var held = await JobLock.TryAcquireAsync(schemas[0].Context, LockName, ct);
		if (held is null)
			return;

		var purge = _clock.UtcNow - _lastPurge >= PurgeEvery;
		foreach (var schema in schemas.Select(s => s.Schema))
		{
			await DeliverDueAsync(schema, ct);
			if (purge)
				await PurgeAsync(schema, ct);
		}
		if (purge)
			_lastPurge = _clock.UtcNow;
	}

	private async Task DeliverDueAsync(string schema, CancellationToken ct)
	{
		await using var scope = _scopes.CreateAsyncScope();
		var db = StoreOf(scope, schema).Context;
		var now = _clock.UtcNow;
		var due = await db.Outbox().AsNoTracking()
			.Where(m => m.ProcessedAt == null && m.FailedAt == null && m.NextAttemptAt <= now)
			.OrderBy(m => m.CreatedAt)
			.Take(BatchSize)
			.ToListAsync(ct);

		foreach (var message in due)
		{
			// Uno scope per evento: i gestori non vedono il change tracker del messaggio precedente.
			await using var eventScope = _scopes.CreateAsyncScope();
			var eventDb = StoreOf(eventScope, schema).Context;
			var delivery = eventScope.ServiceProvider.GetRequiredService<OutboxDelivery>();

			var type = IntegrationEventTypes.Find(message.EventType);
			var @event = type is null ? null : IntegrationEventTypes.Deserialize(type, message.Payload);
			if (@event is null)
			{
				_logger.LogError("Evento {EventId} in {Schema}: tipo {EventType} sconosciuto, fermato", message.Id, schema, message.EventType);
				await eventDb.RecordOutcomeAsync(message.Id, new DeliveryOutcome(
					message.DeliveredHandlers, message.Attempts + 1, now, $"Tipo sconosciuto: {message.EventType}", null, now), ct);
				continue;
			}

			var outcome = await delivery.DeliverAsync(eventScope.ServiceProvider, @event, message.DeliveredHandlers, message.Attempts, _clock.UtcNow, ct);
			await eventDb.RecordOutcomeAsync(message.Id, outcome, ct);
		}
	}

	private async Task PurgeAsync(string schema, CancellationToken ct)
	{
		await using var scope = _scopes.CreateAsyncScope();
		var limit = _clock.UtcNow - _options.KeepProcessedFor;
		var removed = await StoreOf(scope, schema).Context.Outbox()
			.Where(m => m.ProcessedAt != null && m.ProcessedAt < limit)
			.ExecuteDeleteAsync(ct);
		if (removed > 0)
			_logger.LogInformation("Outbox {Schema}: {Removed} eventi consegnati tolti", schema, removed);
	}

	private static IOutboxStore StoreOf(AsyncServiceScope scope, string schema)
		=> scope.ServiceProvider.GetServices<IOutboxStore>().First(s => s.Schema == schema);
}
