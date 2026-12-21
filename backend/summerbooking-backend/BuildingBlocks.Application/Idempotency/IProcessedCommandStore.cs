namespace BuildingBlocks.Application.Idempotency;

/// <summary>Risposta di un comando già eseguito, da ridare a chi lo rimanda con la stessa chiave.</summary>
public sealed record StoredCommand(string Method, string Path, int StatusCode, string? Body);

/// <summary>
/// Comandi già eseguiti con l'header <c>Idempotency-Key</c>, per stabilimento: uno per modulo, ognuno con la sua tabella.
/// Lo usa il filtro comune degli endpoint.
/// </summary>
public interface IProcessedCommandStore
{
	/// <summary>Lunghezza massima della chiave.</summary>
	int KeyMaxLength { get; }

	/// <summary>Prefisso dei codici d'errore del modulo (<c>booking</c>, <c>payment</c>).</summary>
	string ErrorPrefix { get; }

	Task<StoredCommand?> FindAsync(Guid propertyId, string key, CancellationToken ct = default);

	/// <summary>Ricorda la risposta; se un'altra richiesta con la stessa chiave l'ha già fatto, vale la sua.</summary>
	Task RememberAsync(Guid propertyId, string key, string method, string path, int statusCode, string? body, CancellationToken ct = default);
}
