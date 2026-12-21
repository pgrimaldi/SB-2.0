using Shared.Contracts.Events;

namespace Shared.Contracts.Payment;

/// <summary>Cosa è successo, per la campanella del gestionale.</summary>
public static class PaymentActivityKinds
{
	/// <summary>Un promemoria dello scadenziario scade entro il preavviso.</summary>
	public const string ReminderDueSoon = "reminder_due_soon";

	/// <summary>Un promemoria è scaduto e non è segnato «Pagato».</summary>
	public const string ReminderOverdue = "reminder_overdue";

	/// <summary>Link di pagamento scaduto senza pagamento (con la prenotazione annullata, se il gestore l'aveva chiesto).</summary>
	public const string PaymentLinkExpired = "payment_link_expired";

	/// <summary>Rimborso sulla carta non riuscito: va restituito a mano (contanti o bonifico).</summary>
	public const string RefundFailed = "refund_failed";

	/// <summary>
	/// Rimborso di «incassi precedenti» del vecchio gestionale (metodo non noto) non registrato: il gestore restituisce i
	/// soldi e registra il rimborso scegliendo il metodo.
	/// </summary>
	public const string RefundManualRequired = "refund_manual_required";

	/// <summary>La banca ha rifiutato il blocco della carta a garanzia: il cliente ha 24 ore per darne un'altra.</summary>
	public const string GuaranteeDeclined = "guarantee_declined";

	/// <summary>Prenotazione annullata perché la carta a garanzia non è stata sostituita in tempo.</summary>
	public const string GuaranteeExpired = "guarantee_expired";

	/// <summary>Il cliente ha contestato un pagamento con la sua banca.</summary>
	public const string DisputeOpened = "dispute_opened";
}

/// <summary>
/// Attività di Payment da mostrare nella campanella del gestionale. La trasforma in notifiche Notification, per i ruoli
/// indicati.
/// </summary>
/// <param name="Kind">Uno dei codici di <see cref="PaymentActivityKinds"/>.</param>
/// <param name="Roles">Ruoli dello stabilimento che ricevono l'avviso (codici di <c>RoleCodes</c>).</param>
public sealed record PaymentActivity(
	Guid EventId, DateTime OccurredAt, Guid PropertyId, string Kind, Guid? TargetId, IReadOnlyList<string> Roles,
	IReadOnlyDictionary<string, object?>? Details) : IIntegrationEvent;
