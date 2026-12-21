using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Application.Abstractions;

/// <summary>Promemoria dello scadenziario.</summary>
public interface IDueReminderRepository
{
	Task<(IReadOnlyList<DueReminder> Rows, int Total)> ListTableAsync(DueReminderFilter filter, int page, int pageSize, CancellationToken ct = default);

	/// <summary>Somma degli importi con gli stessi filtri, per verso e stato.</summary>
	Task<IReadOnlyList<DueReminderTotalRow>> TotalsAsync(DueReminderFilter filter, CancellationToken ct = default);

	Task<DueReminder?> FindAsync(Guid propertyId, Guid id, CancellationToken ct = default);

	Task<IReadOnlyList<DueReminder>> FindManyAsync(Guid propertyId, IReadOnlyCollection<Guid> ids, CancellationToken ct = default);

	/// <summary>Promemoria non pagati con scadenza entro <paramref name="dueUntil"/> e ancora senza avviso di scadenza vicina.</summary>
	Task<IReadOnlyList<DueReminder>> ListDueSoonAsync(DateOnly dueUntil, int max, CancellationToken ct = default);

	/// <summary>
	/// Promemoria non pagati scaduti prima di <paramref name="today"/>, con meno di <paramref name="maxNotifications"/>
	/// avvisi e nessun avviso dopo <paramref name="notNotifiedSince"/>.
	/// </summary>
	Task<IReadOnlyList<DueReminder>> ListOverdueAsync(DateOnly today, short maxNotifications, DateTime notNotifiedSince, int max, CancellationToken ct = default);

	void Add(DueReminder reminder);

	void Remove(DueReminder reminder);

	Task SaveChangesAsync(CancellationToken ct = default);
}

/// <param name="Statuses">Stati; vuoto = tutti.</param>
/// <param name="Kinds">Versi; vuoto = tutti.</param>
/// <param name="DueFrom">Prima scadenza compresa.</param>
/// <param name="DueTo">Ultima scadenza compresa.</param>
public sealed record DueReminderFilter(
	Guid PropertyId, IReadOnlyCollection<DueReminderStatus> Statuses, IReadOnlyCollection<DueReminderKind> Kinds, DateOnly? DueFrom, DateOnly? DueTo,
	string? Search, string? SortField, bool Descending);

public sealed record DueReminderTotalRow(DueReminderKind Kind, DueReminderStatus Status, decimal Amount);

/// <summary>Tessere prepagate e loro movimenti.</summary>
public interface IWalletRepository
{
	Task<(IReadOnlyList<WalletAccount> Rows, int Total)> ListTableAsync(WalletFilter filter, int page, int pageSize, CancellationToken ct = default);

	Task<WalletAccount?> FindAsync(Guid propertyId, Guid id, CancellationToken ct = default);

	/// <summary>La tessera bloccata fino alla fine della transazione, così il saldo non cambia sotto i piedi.</summary>
	Task<WalletAccount?> FindForUpdateAsync(Guid propertyId, Guid id, CancellationToken ct = default);

	/// <summary>La tessera prepagata attiva del cliente, bloccata come <see cref="FindForUpdateAsync"/>.</summary>
	Task<WalletAccount?> FindByCustomerForUpdateAsync(Guid propertyId, Guid customerId, CancellationToken ct = default);

	Task<WalletAccount?> FindByCustomerAsync(Guid propertyId, Guid customerId, CancellationToken ct = default);

	/// <summary>Tessera attiva con quel numero, bloccata fino alla fine della transazione.</summary>
	Task<WalletAccount?> FindByNumberForUpdateAsync(Guid propertyId, string cardNumber, CancellationToken ct = default);

	/// <summary>Tessere attive dei clienti indicati, di tutti gli stabilimenti (area del cliente).</summary>
	Task<IReadOnlyList<WalletAccount>> ListByCustomersAsync(IReadOnlyCollection<Guid> customerIds, CancellationToken ct = default);

	Task<bool> CardNumberExistsAsync(Guid propertyId, string cardNumber, CancellationToken ct = default);

	Task<IReadOnlyList<WalletTransaction>> ListMovementsAsync(long walletId, int max, CancellationToken ct = default);

	Task<WalletTransaction?> FindMovementAsync(long walletId, Guid movementId, CancellationToken ct = default);

	Task<bool> IsReversedAsync(long movementId, CancellationToken ct = default);

	/// <summary>Il movimento della tessera prodotto da un giorno dello sharing, se c'è già.</summary>
	Task<WalletTransaction?> FindResaleMovementAsync(long walletId, Guid offerId, WalletMovementType type, CancellationToken ct = default);

	void Add(WalletAccount wallet);

	/// <summary>Elimina la tessera (cancellazione logica).</summary>
	void Remove(WalletAccount wallet);

	void AddMovement(WalletTransaction movement);

	void AddLedgerEntry(LedgerEntry entry);

	Task SaveChangesAsync(CancellationToken ct = default);

	Task<IAsyncDisposable> BeginTransactionAsync(CancellationToken ct = default);

	Task CommitAsync(CancellationToken ct = default);
}

/// <param name="CustomerIds">Clienti trovati dalla ricerca per nome, oltre al numero della tessera.</param>
/// <param name="WithCredit">true = solo con credito, false = solo senza, null = tutte.</param>
public sealed record WalletFilter(
	Guid PropertyId, string? Search, IReadOnlyCollection<Guid> CustomerIds, bool? WithCredit, string? SortField, bool Descending);

/// <summary>Impostazioni dei pagamenti e commissioni per stabilimento.</summary>
public interface IPaymentSettingsRepository
{
	Task<PaymentSettings?> FindSettingsAsync(Guid propertyId, CancellationToken ct = default);

	Task<GatewayCommissionSetting?> FindCommissionAsync(Guid propertyId, CancellationToken ct = default);

	void Add(PaymentSettings settings);

	void Add(GatewayCommissionSetting commission);

	Task SaveChangesAsync(CancellationToken ct = default);
}
