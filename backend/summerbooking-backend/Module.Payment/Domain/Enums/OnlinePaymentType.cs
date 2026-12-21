namespace Module.Payment.Domain.Enums;

/// <summary>Perché si paga online (<see cref="Entities.Charge"/>).</summary>
public enum OnlinePaymentType
{
	/// <summary>Tutto l'importo, dal sito o dall'app.</summary>
	PayNow = 0,

	/// <summary>Acconto dal sito o dall'app, il resto in spiaggia.</summary>
	AdvanceBalance = 1,

	/// <summary>Carta a garanzia: carta salvata e importo bloccato prima dell'arrivo, trattenuto solo se il gestore lo chiede.</summary>
	PayAtProperty = 2,

	/// <summary>Link di pagamento mandato dal gestore.</summary>
	PaymentLink = 3,

	/// <summary>Addebito della carta salvata chiesto dal gestore («Richiedi pagamento») senza il cliente presente.</summary>
	OffSessionCharge = 4,

	/// <summary>Prenotazione da confermare: importo bloccato alla richiesta, incassato alla conferma del gestore.</summary>
	ConfirmationHold = 5,

	/// <summary>
	/// Caparra di un tavolo prenotato online: carta salvata alla prenotazione, caparra bloccata qualche giorno prima e
	/// liberata a fine giornata se il gestore non la trattiene.
	/// </summary>
	TableDeposit = 6
}
