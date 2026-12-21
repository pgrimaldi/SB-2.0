namespace Module.Payment.Application.Abstractions;

/// <summary>Tipi degli avvisi (webhook) di Stripe gestiti dal modulo.</summary>
public static class StripeEvents
{
	public const string PaymentIntentSucceeded = "payment_intent.succeeded";
	public const string PaymentIntentAmountCapturableUpdated = "payment_intent.amount_capturable_updated";
	public const string PaymentIntentPaymentFailed = "payment_intent.payment_failed";
	public const string PaymentIntentCanceled = "payment_intent.canceled";
	public const string PaymentIntentProcessing = "payment_intent.processing";
	public const string SetupIntentSucceeded = "setup_intent.succeeded";
	public const string ChargeRefunded = "charge.refunded";
	public const string ChargeRefundUpdated = "charge.refund.updated";
	public const string RefundUpdated = "refund.updated";
	public const string RefundFailed = "refund.failed";
	public const string ChargeDisputeCreated = "charge.dispute.created";
	public const string ChargeDisputeClosed = "charge.dispute.closed";
	public const string AccountUpdated = "account.updated";
	public const string AccountApplicationDeauthorized = "account.application.deauthorized";
}

/// <summary>Stati Stripe di pagamenti, salvataggi della carta e rimborsi.</summary>
public static class StripeStatuses
{
	public const string RequiresPaymentMethod = "requires_payment_method";
	public const string RequiresAction = "requires_action";
	public const string Processing = "processing";
	public const string RequiresCapture = "requires_capture";
	public const string Succeeded = "succeeded";
	public const string Canceled = "canceled";
	public const string Failed = "failed";

	/// <summary>Contestazione chiusa a favore dello stabilimento.</summary>
	public const string DisputeWon = "won";
}

/// <summary>Tipi di metodo di pagamento di Stripe.</summary>
public static class StripeMethodTypes
{
	public const string Card = "card";
	public const string Paypal = "paypal";
	public const string Klarna = "klarna";
	public const string Satispay = "satispay";
}

/// <summary>Altri valori fissi delle chiamate a Stripe.</summary>
public static class StripeValues
{
	public const string CaptureManual = "manual";
	public const string CaptureAutomatic = "automatic";

	/// <summary>Carta usabile anche senza il cliente presente.</summary>
	public const string OffSession = "off_session";

	public const string CurrencyEur = "eur";

	/// <summary>Codice di rifiuto generico, quando la banca non ne dà uno.</summary>
	public const string DeclinedCode = "declined";
}
