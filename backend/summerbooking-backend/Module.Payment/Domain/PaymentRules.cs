using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Domain;

/// <summary>Regole dei movimenti usate da più servizi.</summary>
public static class PaymentRules
{
	/// <summary>Metodi che il gestore sceglie a mano: gli altri li scrive il programma.</summary>
	public static readonly IReadOnlySet<PaymentMode> ManualModes =
		new HashSet<PaymentMode> { PaymentMode.Cash, PaymentMode.CreditCard, PaymentMode.BankTransfer, PaymentMode.Other };

	/// <summary>Pagamento arrivato online (carta, PayPal, Klarna, Satispay, link).</summary>
	public static bool IsOnline(LedgerSource source) => source is LedgerSource.OnlineGateway or LedgerSource.PaymentLink;

	/// <summary>
	/// Movimenti che il gestore può eliminare o modificare: incassi, acconti e pagamenti online delle prenotazioni. Non i
	/// rimborsi (i soldi sono usciti), gli storni, gli spostamenti di «Dividi conto» né le ricariche delle tessere.
	/// </summary>
	public static bool IsEditable(LedgerEntry entry)
		=> !entry.IsReversal
			&& entry.ReservationPublicId is not null
			&& entry.EntryType is LedgerEntryType.Payment or LedgerEntryType.Deposit
			&& entry.Source is LedgerSource.Manual or LedgerSource.OnlineGateway or LedgerSource.PaymentLink;

	/// <summary>Righe massime di una tabella scaricata (file) o di un'operazione su più righe.</summary>
	public const int MaxBulkIds = Shared.Dtos.BulkIdsRequest.MaxIds;

	/// <summary>Promemoria: avvisi di scadenza superata, uno al giorno.</summary>
	public const short MaxOverdueNotifications = 7;
}
