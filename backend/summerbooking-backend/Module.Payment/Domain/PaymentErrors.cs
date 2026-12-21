namespace Module.Payment.Domain;

/// <summary>Codici di errore stabili del modulo Payment, tradotti dal frontend.</summary>
public static class PaymentErrors
{
	public const string PropertyRequired = "payment.property_required";
	public const string EntryNotFound = "payment.entry_not_found";
	public const string EntryNotVoidable = "payment.entry_not_voidable";
	public const string EntryAlreadyVoided = "payment.entry_already_voided";
	public const string RefundNotVoidable = "payment.refund_not_voidable";
	public const string ReservationNotFound = "payment.reservation_not_found";
	public const string InvalidAmount = "payment.invalid_amount";
	public const string InvalidMode = "payment.invalid_mode";

	/// <summary>Rimborso di un incasso senza metodo noto («incassi precedenti»): il gestore deve scegliere il metodo.</summary>
	public const string RefundModeRequired = "payment.refund_mode_required";
	public const string ExportTooLarge = "payment.export_too_large";
	public const string ReminderNotFound = "payment.reminder_not_found";
	public const string PrepaidCardNotFound = "payment.prepaid_card_not_found";
	public const string PrepaidCardExists = "payment.prepaid_card_exists";
	public const string PrepaidCardCustomerNotFound = "payment.prepaid_card_customer_not_found";

	/// <summary>Il cliente non ha né email né telefono: la tessera non si può mandare a nessuno.</summary>
	public const string PrepaidCardCustomerWithoutContacts = "payment.prepaid_card_customer_without_contacts";

	public const string PrepaidCardInsufficientCredit = "payment.prepaid_card_insufficient_credit";

	/// <summary>La tessera ha ancora credito: per eliminarla serve la conferma (il credito si perde).</summary>
	public const string PrepaidCardHasCredit = "payment.prepaid_card_has_credit";

	public const string PrepaidCardMovementNotFound = "payment.prepaid_card_movement_not_found";
	public const string PrepaidCardMovementNotReversible = "payment.prepaid_card_movement_not_reversible";
	public const string PrepaidCardWithoutEmail = "payment.prepaid_card_without_email";
	public const string ChargeItemsMismatch = "payment.charge_items_mismatch";

	/// <summary>Il collegamento a Stripe non si fa da una sessione impersonata.</summary>
	public const string NotAllowedWhileImpersonating = "auth.not_allowed_while_impersonating";

	public const string StripeCodeInvalid = "payment.stripe_code_invalid";
	public const string StripeStateInvalid = "payment.stripe_state_invalid";

	/// <summary>Il conto Stripe è già collegato a uno stabilimento di un altro titolare.</summary>
	public const string StripeAccountTaken = "payment.stripe_account_taken";

	public const string StripeUnavailable = "payment.stripe_unavailable";
	public const string StripeNotConnected = "payment.stripe_not_connected";

	/// <summary>Ci sono importi bloccati sulle carte o rimborsi in corso: il conto non si scollega.</summary>
	public const string StripeDisconnectBlocked = "payment.stripe_disconnect_blocked";

	/// <summary>Pagamento online non attivo per lo stabilimento (conto Stripe mancante o pagamenti online spenti).</summary>
	public const string OnlineUnavailable = "payment.online_unavailable";

	public const string CheckoutNotFound = "payment.checkout_not_found";
	public const string PaymentLinkNotFound = "payment.payment_link_not_found";

	/// <summary>Il link non si può più pagare (pagato, annullato o scaduto).</summary>
	public const string PaymentLinkNotPayable = "payment.payment_link_not_payable";

	/// <summary>Importo del link oltre il residuo della prenotazione (<c>balance</c>).</summary>
	public const string PaymentLinkOverBalance = "payment.payment_link_over_balance";

	public const string PaymentLinkExpiryInvalid = "payment.payment_link_expiry_invalid";
	public const string PaymentLinkWithoutEmail = "payment.payment_link_without_email";

	/// <summary>La prenotazione è annullata o nel cestino.</summary>
	public const string ReservationNotActive = "payment.reservation_not_active";

	/// <summary>Il movimento non si rimborsa (non è un incasso, o è già stato rimborsato tutto).</summary>
	public const string EntryNotRefundable = "payment.entry_not_refundable";

	/// <summary>Importo del rimborso oltre il rimborsabile (<c>available</c>).</summary>
	public const string RefundOverAvailable = "payment.refund_over_available";

	/// <summary>La banca ha rifiutato la carta (<c>reason</c>: codice Stripe).</summary>
	public const string CardDeclined = "payment.card_declined";

	public const string SavedCardNotFound = "payment.saved_card_not_found";

	/// <summary>Numero ed email non corrispondono a una tessera attiva utilizzabile online.</summary>
	public const string PrepaidCardInvalid = "payment.prepaid_card_invalid";
}
