using Module.Payment.Domain.Entities;

namespace Module.Payment.Application.Abstractions;

/// <summary>Comandi già eseguiti con l'header <c>Idempotency-Key</c>.</summary>
public interface IProcessedCommandRepository
{
	Task<ProcessedCommand?> FindAsync(Guid propertyId, string key, CancellationToken ct = default);

	/// <summary>Ricorda il comando; se un'altra richiesta con la stessa chiave l'ha già fatto, vale il suo.</summary>
	Task TryAddAsync(ProcessedCommand command, CancellationToken ct = default);

	Task<int> PurgeBeforeAsync(DateTime cutoff, CancellationToken ct = default);
}
