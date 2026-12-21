namespace Shared.Contracts.Payment;

/// <summary>Pagamento di una prenotazione dal sito con la tessera prepagata dello stabilimento.</summary>
/// <param name="CardNumber">Numero della tessera.</param>
/// <param name="Email">Email del titolare della tessera: con il numero, è il modo di riconoscerla online.</param>
public sealed record OnlinePrepaidPayment(
	Guid PropertyId, Guid ReservationId, string CardNumber, string Email, decimal Amount, DateOnly? StayFrom, DateOnly? StayTo,
	ReservationAuditLabels? Labels);

/// <summary>
/// Tessera prepagata usata dal sito: lo implementa Payment, lo chiama Booking. Il credito si scala subito e il pagamento
/// vale come incasso della prenotazione (metodo «tessera»); annullando la prenotazione il credito torna tutto.
/// </summary>
public interface IOnlinePrepaidCards
{
	/// <summary>
	/// Scala il credito. Errori: <c>payment.prepaid_card_invalid</c> (numero ed email non corrispondono a una tessera
	/// attiva con email) e <c>payment.prepaid_card_insufficient_credit</c>.
	/// </summary>
	Task PayAsync(OnlinePrepaidPayment payment, CancellationToken ct = default);
}
