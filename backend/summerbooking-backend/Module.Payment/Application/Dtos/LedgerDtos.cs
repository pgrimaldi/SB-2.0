using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Shared.Utils;

namespace Module.Payment.Application.Dtos;

/// <summary>
/// Un movimento di una prenotazione: <c>amount</c> è positivo se entra, negativo se esce. I movimenti eliminati o
/// modificati, e i loro storni, non ci sono: restano solo nel registro.
/// </summary>
/// <param name="Type">deposit, payment, refund.</param>
/// <param name="Mode">Codici di <c>PaymentModeCodes</c>; null se il gestore non ha indicato il metodo.</param>
/// <param name="Source">manual, online_gateway, payment_link…</param>
/// <param name="Online">Pagamento online: si può eliminare (con l'avviso che i soldi restano su Stripe) o rimborsare.</param>
public sealed record LedgerEntryDto(
	Guid Id, Guid? ReservationId, string Type, string? Mode, string Source, bool Online, decimal Amount, DateTime OccurredAt, string? Note,
	Guid? RecordedByUserId)
{
	public static LedgerEntryDto FromEntity(LedgerEntry e)
		=> new(e.PublicId, e.ReservationPublicId, Codes.Of(e.EntryType), e.PaymentMode is { } m ? Codes.Of(m) : null, Codes.Of(e.Source),
			PaymentRules.IsOnline(e.Source), e.SignedAmount, e.OccurredAt, e.Note, e.RecordedByUserId);
}

/// <summary>Modifica di un movimento: tutti i campi, come li mostra il popup.</summary>
/// <param name="Mode">Metodo (solo quelli che si scelgono a mano); null = nessun metodo.</param>
/// <param name="Date">Giorno dell'incasso (calendario italiano).</param>
public sealed record UpdateEntryRequest(decimal Amount, string? Mode, DateOnly Date, string? Note);
