namespace Module.Payment.Domain.Enums;

/// <summary>Da dove nasce un movimento di incasso (<see cref="Entities.LedgerEntry"/>).</summary>
public enum LedgerSource
{
	Manual = 0,
	OnlineGateway = 1,
	PaymentLink = 2,
	PosOfsale = 3,
	PosTeamsystem = 4,
	Wallet = 5,
	Agreement = 6,
	/// <summary>Incassato spostato fra prenotazioni con «Dividi conto»: non entra né esce dalla cassa.</summary>
	ReservationSplit = 7,

	/// <summary>
	/// Incassi precedenti di una prenotazione migrata dal vecchio gestionale, in un movimento solo (il dettaglio non c'era):
	/// conta nel pagato ma non compare in «Transazioni».
	/// </summary>
	OpeningBalance = 8
}
