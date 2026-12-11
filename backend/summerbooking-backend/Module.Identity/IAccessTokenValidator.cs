namespace Module.Identity;

/// <summary>
/// Controllo, a ogni richiesta, che un access token utente valga ancora: i claim fotografano ruolo e stabilimento al momento
/// dell'emissione, ma l'account può essere cambiato, cancellato o avere le sessioni chiuse d'autorità. L'host lo chiama dopo la
/// verifica della firma.
/// </summary>
public interface IAccessTokenValidator
{
	/// <summary>
	/// Vero se l'account esiste e non è cancellato, ruolo e stabilimento coincidono con i claim e il token non è stato emesso
	/// prima dell'ultima revoca. Per l'impersonazione si passa il titolare (soggetto del token).
	/// </summary>
	Task<bool> IsValidAsync(Guid userId, string? role, Guid? propertyId, DateTimeOffset issuedAt, CancellationToken ct = default);

	/// <summary>
	/// Vero se chi impersona è ancora un systemadmin attivo e non ha avuto le sessioni chiuse dopo l'emissione del token.
	/// </summary>
	Task<bool> IsImpersonatorValidAsync(Guid impersonatorUserId, DateTimeOffset issuedAt, CancellationToken ct = default);
}
