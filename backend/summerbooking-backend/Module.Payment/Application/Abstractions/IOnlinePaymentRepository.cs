using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Application.Abstractions;

/// <summary>Filtri di «Richieste di pagamento». Le righe eliminate dal gestore non ci sono.</summary>
/// <param name="From">Primo istante (UTC) di creazione compreso.</param>
/// <param name="To">Primo istante (UTC) di creazione escluso.</param>
public sealed record PaymentLinkFilter(
	Guid PropertyId, IReadOnlyCollection<PaymentRequestStatus> Statuses, DateTime? From, DateTime? To, string? Search, string? SortField, bool Descending);

/// <summary>Somma degli importi dei link per stato.</summary>
public sealed record PaymentLinkTotalRow(PaymentRequestStatus Status, int Count, decimal Amount);

/// <summary>Filtri del riepilogo delle commissioni (systemadmin): pagamenti online riusciti.</summary>
/// <param name="From">Primo istante (UTC) del pagamento compreso.</param>
/// <param name="To">Primo istante (UTC) del pagamento escluso.</param>
/// <param name="TotalMin">Totale pagato dal cliente, minimo compreso.</param>
/// <param name="TotalMax">Totale pagato dal cliente, massimo compreso.</param>
public sealed record CommissionReportFilter(
	IReadOnlyCollection<Guid> PropertyIds, IReadOnlyCollection<CommissionChannel> Channels, DateTime? From, DateTime? To, decimal? TotalMin,
	decimal? TotalMax, string? Search, string? SortField, bool Descending);

/// <summary>Totali del riepilogo delle commissioni.</summary>
public sealed record CommissionReportTotals(int Count, decimal Amount, decimal Total, decimal Commission);

/// <summary>Pagamenti online, rimborsi, link di pagamento, conti collegati, carte salvate ed eventi di Stripe.</summary>
public interface IOnlinePaymentRepository
{
	// ----- Conti collegati -----

	/// <summary>Conto attivo (collegato e non revocato) dello stabilimento.</summary>
	Task<ConnectedAccount?> FindActiveAccountAsync(Guid propertyId, CancellationToken ct = default);

	/// <summary>Riga del conto dello stabilimento, anche revocata.</summary>
	Task<ConnectedAccount?> FindAccountRowAsync(Guid propertyId, CancellationToken ct = default);

	/// <summary>Stabilimenti che usano un conto Stripe (solo righe attive).</summary>
	Task<IReadOnlyList<ConnectedAccount>> ListAccountUsersAsync(string stripeAccountId, CancellationToken ct = default);

	void Add(ConnectedAccount account);

	void Add(StripeConnectState state);

	/// <summary>Consuma lo <c>state</c> del collegamento: vero solo la prima volta, per lo stesso utente e stabilimento, entro la scadenza.</summary>
	Task<bool> TryConsumeStateAsync(string state, Guid userId, Guid propertyId, DateTime now, CancellationToken ct = default);

	/// <summary>Cancella i valori <c>state</c> scaduti prima di <paramref name="before"/>; restituisce quanti.</summary>
	Task<int> DeleteExpiredStatesAsync(DateTime before, CancellationToken ct = default);

	// ----- Pagamenti -----

	void Add(Charge charge);

	Task<Charge?> FindChargeAsync(Guid publicId, CancellationToken ct = default);

	Task<Charge?> FindChargeByIntentAsync(string intentId, CancellationToken ct = default);

	Task<Charge?> FindChargeBySetupAsync(string setupIntentId, CancellationToken ct = default);

	Task<Charge?> FindChargeByStripeChargeAsync(string stripeChargeId, CancellationToken ct = default);

	Task<Charge?> FindChargeByIdAsync(long id, CancellationToken ct = default);

	/// <summary>Pagamenti di una prenotazione, dal più recente, compresi quelli dei link di gruppo con una sua quota.</summary>
	Task<IReadOnlyList<Charge>> ListChargesByReservationAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	/// <summary>Carte a garanzia salvate il cui blocco va fatto adesso.</summary>
	Task<IReadOnlyList<Charge>> ListHoldsDueAsync(DateTime now, int max, CancellationToken ct = default);

	/// <summary>Importi bloccati da liberare: la garanzia dopo la fine della prenotazione.</summary>
	Task<IReadOnlyList<Charge>> ListReleasesDueAsync(DateTime now, int max, CancellationToken ct = default);

	/// <summary>Pagamenti in sospeso con il blocco già scaduto per Stripe, da rileggere.</summary>
	Task<IReadOnlyList<Charge>> ListExpiredAuthorizationsAsync(DateTime now, int max, CancellationToken ct = default);

	/// <summary>Ci sono importi bloccati o rimborsi in corso sul conto dello stabilimento (lo scollegamento va impedito).</summary>
	Task<bool> HasOpenMoneyAsync(Guid propertyId, CancellationToken ct = default);

	// ----- Rimborsi -----

	void Add(Domain.Entities.Refund refund);

	Task<Domain.Entities.Refund?> FindRefundByStripeIdAsync(string stripeRefundId, CancellationToken ct = default);

	Task<Domain.Entities.Refund?> FindRefundAsync(Guid publicId, CancellationToken ct = default);

	// ----- Link di pagamento -----

	void Add(PaymentRequestLink link);

	/// <summary>Link dello stabilimento, anche tolto dall'elenco.</summary>
	Task<PaymentRequestLink?> FindLinkAsync(Guid propertyId, Guid publicId, CancellationToken ct = default);

	/// <summary>Link per la pagina pubblica di pagamento, di qualunque stabilimento.</summary>
	Task<PaymentRequestLink?> FindPublicLinkAsync(Guid publicId, CancellationToken ct = default);

	Task<PaymentRequestLink?> FindLinkByIdAsync(long id, CancellationToken ct = default);

	Task<IReadOnlyList<PaymentRequestLink>> FindLinksAsync(Guid propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);

	/// <summary>Link in attesa della prenotazione, compresi i link di gruppo con una sua quota.</summary>
	Task<IReadOnlyList<PaymentRequestLink>> ListPendingLinksAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	Task<IReadOnlyList<PaymentRequestLink>> ListPendingLinksOfPropertyAsync(Guid propertyId, CancellationToken ct = default);

	Task<IReadOnlyList<PaymentRequestLink>> ListExpiredLinksAsync(DateTime now, int max, CancellationToken ct = default);

	/// <summary>Link ancora da pagare che scadono entro <paramref name="until"/> e senza promemoria.</summary>
	Task<IReadOnlyList<PaymentRequestLink>> ListLinksToRemindAsync(DateTime now, DateTime until, int max, CancellationToken ct = default);

	Task<(IReadOnlyList<PaymentRequestLink> Rows, int Total)> ListLinkTableAsync(PaymentLinkFilter filter, int page, int pageSize, CancellationToken ct = default);

	Task<IReadOnlyList<PaymentLinkTotalRow>> LinkTotalsAsync(PaymentLinkFilter filter, CancellationToken ct = default);

	// ----- Carte salvate -----

	Task<CustomerGatewayProfile?> FindProfileAsync(Guid accountId, CancellationToken ct = default);

	void Add(CustomerGatewayProfile profile);

	/// <summary>Profili con carte salvate non usati da prima di <paramref name="before"/>.</summary>
	Task<IReadOnlyList<CustomerGatewayProfile>> ListUnusedProfilesAsync(DateTime before, int max, CancellationToken ct = default);

	void Remove(CustomerGatewayProfile profile);

	// ----- Riepilogo delle commissioni -----

	Task<(IReadOnlyList<Charge> Rows, int Total)> ListCommissionTableAsync(CommissionReportFilter filter, int page, int pageSize, CancellationToken ct = default);

	Task<CommissionReportTotals> CommissionTotalsAsync(CommissionReportFilter filter, CancellationToken ct = default);

	// ----- Webhook -----

	/// <summary>Registra l'evento; falso se era già arrivato.</summary>
	Task<bool> TryAddEventAsync(WebhookEvent webhookEvent, CancellationToken ct = default);

	/// <summary>Eventi da elaborare o da riprovare, in ordine di arrivo.</summary>
	Task<IReadOnlyList<long>> ListEventsToProcessAsync(DateTime now, int max, CancellationToken ct = default);

	Task<WebhookEvent?> FindEventAsync(long id, CancellationToken ct = default);

	// ----- Salvataggio -----

	Task SaveChangesAsync(CancellationToken ct = default);

	/// <summary>Salva; falso, senza salvare niente, se un'altra operazione ha cambiato le stesse righe o scritto la stessa chiave.</summary>
	Task<bool> TrySaveChangesAsync(CancellationToken ct = default);

	/// <summary>Dimentica le modifiche non salvate (dopo un conflitto, prima di rileggere).</summary>
	void DiscardChanges();
}
