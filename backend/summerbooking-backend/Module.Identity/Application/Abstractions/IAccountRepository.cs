using Module.Identity.Application.Dtos;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;

namespace Module.Identity.Application.Abstractions;

/// <summary>Account di login; le letture includono sempre il ruolo. Gli account cancellati non compaiono.</summary>
/// <param name="SortField">Uno di <c>StaffSortFields</c>; null = ruolo, poi email.</param>
public sealed record StaffPageFilter(Guid PropertyId, string? Search, string? SortField, bool Descending, int Page, int PageSize);

public interface IAccountRepository
{
	Task<Account?> GetByIdAsync(long id, CancellationToken ct = default);
	Task<Account?> GetByPublicIdAsync(Guid publicId, CancellationToken ct = default);
	Task<IReadOnlyList<Account>> ListByPublicIdsAsync(IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);

	/// <summary>Ruolo, stabilimento e ultima revoca dell'account, senza caricarlo; null se non esiste o è cancellato.</summary>
	Task<AccountAccessState?> GetAccessStateAsync(Guid publicId, CancellationToken ct = default);

	/// <summary>Account per email, senza distinguere maiuscole e minuscole: si entra solo con l'email.</summary>
	Task<Account?> FindForLoginAsync(string email, CancellationToken ct = default);

	/// <summary>
	/// Account vivo con l'email. L'indice unico ne ammette uno solo; l'ordine per ultimo accesso decide soltanto se i
	/// dati ne contengono più di uno.
	/// </summary>
	Task<Account?> FindByEmailAsync(string email, CancellationToken ct = default);
	Task<Account?> FindByProviderAsync(LoginMethod provider, string subject, CancellationToken ct = default);
	Task<bool> EmailExistsAsync(string email, long? excludeId = null, CancellationToken ct = default);

	Task<IReadOnlyList<Account>> ListByPropertyAsync(Guid propertyId, CancellationToken ct = default);

	/// <summary>Pagina della tabella degli utenti dello stabilimento (ricerca in email e cellulare).</summary>
	Task<(IReadOnlyList<Account> Accounts, int Total)> ListPageAsync(StaffPageFilter filter, CancellationToken ct = default);

	/// <summary>Blocca la riga dell'account fino alla fine della transazione (SELECT … FOR UPDATE).</summary>
	Task LockAsync(Guid propertyId, Guid publicId, CancellationToken ct = default);

	/// <summary>
	/// Blocca la riga dell'account fino alla fine della transazione, a prescindere dallo stabilimento: serve ai salvataggi
	/// dell'utente sul proprio account, che può non averne uno.
	/// </summary>
	Task LockByPublicIdAsync(Guid publicId, CancellationToken ct = default);

	/// <summary>
	/// Serializza fino alla fine della transazione i salvataggi con la stessa email (lock consultivo, senza distinguere
	/// maiuscole e minuscole): il controllo «email già usata» e la scrittura diventano una cosa sola.
	/// </summary>
	Task LockEmailAsync(string email, CancellationToken ct = default);
	Task<Account?> GetInPropertyAsync(Guid propertyId, Guid publicId, CancellationToken ct = default);
	Task<Account?> FindOwnerAsync(Guid propertyId, CancellationToken ct = default);

	void Add(Account account);
	void Remove(Account account);
}
