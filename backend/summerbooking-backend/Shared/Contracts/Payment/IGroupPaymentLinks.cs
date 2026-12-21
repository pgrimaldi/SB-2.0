namespace Shared.Contracts.Payment;

/// <summary>Quota di una prenotazione in un link di pagamento di gruppo.</summary>
public sealed record GroupPaymentLinkShare(Guid ReservationId, decimal Amount);

/// <summary>Link di pagamento unico per più prenotazioni di un gruppo, pagato da una persona per tutti.</summary>
/// <param name="GroupId">public_id del gruppo di prenotazioni.</param>
/// <param name="PayerReservationId">Prenotazione di chi paga: numero, nome ed email del link vengono da lì.</param>
/// <param name="PayerCustomerId">Cliente che paga, a cui vanno gli incassi; null = il cliente di ogni prenotazione.</param>
/// <param name="Shares">Quanto va a ogni prenotazione: l'importo del link è la loro somma.</param>
/// <param name="ExpiresAt">Scadenza; null = la durata predefinita dei link.</param>
/// <param name="SendEmail">Manda subito l'email a chi paga.</param>
/// <param name="Email">Indirizzo a cui mandarlo; predefinito l'email del cliente della prenotazione di chi paga.</param>
/// <param name="Language">Lingua dell'email e della pagina di pagamento; predefinita quella della prenotazione di chi paga.</param>
public sealed record GroupPaymentLinkRequest(
	Guid PropertyId, Guid GroupId, string GroupName, Guid PayerReservationId, Guid? PayerCustomerId, IReadOnlyList<GroupPaymentLinkShare> Shares,
	bool IsDeposit, DateTime? ExpiresAt, bool SendEmail, string? Email, string? Language);

/// <summary>Link di gruppo creato.</summary>
/// <param name="Url">Indirizzo da mandare a chi paga.</param>
public sealed record GroupPaymentLink(
	Guid LinkId, string Url, decimal Amount, DateTime? ExpiresAt, string? RecipientEmail, bool Sent, IReadOnlyList<GroupPaymentLinkShare> Shares);

/// <summary>
/// Link di pagamento di gruppo: lo implementa Payment, lo chiama Booking. A pagamento riuscito ogni prenotazione riceve il
/// suo incasso; annullare una prenotazione del gruppo o incassarla in cassa annulla tutto il link.
/// </summary>
public interface IGroupPaymentLinks
{
	/// <summary>
	/// Crea il link (e manda l'email, se richiesto); i link ancora aperti delle stesse prenotazioni si annullano. Errori:
	/// <c>payment.online_unavailable</c>, <c>payment.reservation_not_found</c>, <c>payment.reservation_not_active</c>,
	/// <c>payment.payment_link_over_balance</c>, <c>payment.payment_link_expiry_invalid</c>,
	/// <c>payment.payment_link_without_email</c>, <c>payment.invalid_amount</c>.
	/// </summary>
	Task<GroupPaymentLink> CreateAsync(GroupPaymentLinkRequest request, CancellationToken ct = default);
}
