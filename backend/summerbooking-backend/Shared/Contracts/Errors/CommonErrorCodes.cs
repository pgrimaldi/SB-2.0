namespace Shared.Contracts.Errors;

/// <summary>Codici trasversali a tutti i moduli. Un codice rilasciato non si rinomina.</summary>
public static class CommonErrorCodes
{
	public const string ValidationFailed = "validation.failed";
	public const string Unexpected = "server.unexpected";
	public const string Unauthenticated = "auth.unauthenticated";
	public const string Forbidden = "auth.forbidden";
	public const string NotFound = "resource.not_found";
	public const string TooManyRequests = "auth.too_many_attempts";
	/// <summary>La versione in <c>If-Match</c> non è più quella dei dati: niente è cambiato.</summary>
	public const string VersionConflict = "resource.version_conflict";
	/// <summary>Salvataggio con controllo di versione senza <c>If-Match</c>, o con un valore illeggibile.</summary>
	public const string PreconditionRequired = "resource.precondition_required";
}
