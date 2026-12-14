using Microsoft.EntityFrameworkCore;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>
/// L'outbox di un modulo, sul suo DbContext dello scope corrente. Il publisher sceglie in quale outbox scrivere
/// guardando lo stato dei contesti (transazione aperta, modifiche in sospeso); il dispatcher li svuota.
/// </summary>
internal interface IOutboxStore
{
	string Schema { get; }

	DbContext Context { get; }
}

internal sealed class OutboxStore<TContext> : IOutboxStore where TContext : DbContext
{
	private readonly Lazy<TContext> _context;

	public OutboxStore(string schema, Func<TContext> context)
	{
		Schema = schema;
		_context = new Lazy<TContext>(context);
	}

	public string Schema { get; }

	public DbContext Context => _context.Value;
}

/// <summary>Operazioni sull'outbox di un contesto, comuni a publisher e dispatcher.</summary>
internal static class OutboxContext
{
	public static bool InTransaction(this DbContext db) => db.Database.CurrentTransaction is not null;

	public static bool HasPendingChanges(this DbContext db) => db.ChangeTracker.HasChanges();

	public static bool HasTrackedEntities(this DbContext db) => db.ChangeTracker.Entries().Any();

	public static DbSet<OutboxMessage> Outbox(this DbContext db) => db.Set<OutboxMessage>();

	/// <summary>Esito di una consegna, scritto senza passare dal change tracker (non salva altro per sbaglio).</summary>
	public static Task<int> RecordOutcomeAsync(this DbContext db, Guid id, DeliveryOutcome outcome, CancellationToken ct)
		=> db.Outbox().Where(m => m.Id == id).ExecuteUpdateAsync(s => s
			.SetProperty(m => m.DeliveredHandlers, outcome.DeliveredHandlers)
			.SetProperty(m => m.Attempts, outcome.Attempts)
			.SetProperty(m => m.NextAttemptAt, outcome.NextAttemptAt)
			.SetProperty(m => m.LastError, outcome.LastError)
			.SetProperty(m => m.ProcessedAt, outcome.ProcessedAt)
			.SetProperty(m => m.FailedAt, outcome.FailedAt), ct);
}
