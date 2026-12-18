namespace Module.Payment.Application.Abstractions;

/// <summary>Un pagamento da aprire su Stripe. Importi in centesimi.</summary>
/// <param name="ConnectedAccount">Conto dello stabilimento: destinatario (<paramref name="Direct"/> falso) o conto che incassa.</param>
/// <param name="Direct">Pagamento sul conto dello stabilimento, senza commissione.</param>
/// <param name="FeeCents">Commissione di Summer Booking (solo se non è diretto).</param>
/// <param name="ManualCapture">Blocca l'importo senza incassarlo.</param>
/// <param name="MethodTypes">Tipi di metodo Stripe ammessi (<c>card</c>, <c>paypal</c>, <c>klarna</c>, <c>satispay</c>).</param>
/// <param name="OffSession">Addebito della carta salvata senza il cliente presente (lo conferma subito il server).</param>
/// <param name="SaveCard">Tiene la carta per addebiti futuri.</param>
public sealed record StripeIntentRequest(
	long Cents, string Currency, string ConnectedAccount, bool Direct, long FeeCents, bool ManualCapture, IReadOnlyList<string> MethodTypes,
	string? CustomerId, string? PaymentMethodId, bool OffSession, bool SaveCard, string Description, string? ReceiptEmail,
	IReadOnlyDictionary<string, string> Metadata, string IdempotencyKey);

/// <summary>Stato di un pagamento su Stripe.</summary>
/// <param name="Status">Stato Stripe (<c>requires_payment_method</c>, <c>requires_action</c>, <c>processing</c>, <c>requires_capture</c>, <c>succeeded</c>, <c>canceled</c>).</param>
/// <param name="CaptureBefore">Fino a quando vale il blocco sulla carta.</param>
/// <param name="FailureCode">Codice del rifiuto della banca, se c'è.</param>
public sealed record StripeIntent(
	string Id, string Status, string? ClientSecret, string? ChargeId, long AmountReceived, long AmountCapturable, DateTime? CaptureBefore,
	string? MethodType, string? PaymentMethodId, string? CustomerId, string? FailureCode, IReadOnlyDictionary<string, string> Metadata)
{
	public bool Succeeded => Status == StripeStatuses.Succeeded;
	public bool RequiresCapture => Status == StripeStatuses.RequiresCapture;
	public bool Canceled => Status == StripeStatuses.Canceled;
	public bool RequiresAction => Status == StripeStatuses.RequiresAction;
}

/// <summary>Salvataggio di una carta su Stripe (SetupIntent).</summary>
public sealed record StripeSetup(string Id, string Status, string? ClientSecret, string? PaymentMethodId, string? CustomerId, IReadOnlyDictionary<string, string> Metadata);

/// <summary>Carta salvata.</summary>
public sealed record StripeCard(string Id, string? Brand, string? Last4, int ExpMonth, int ExpYear);

/// <summary>Rimborso su Stripe.</summary>
/// <param name="Status"><c>pending</c>, <c>requires_action</c>, <c>succeeded</c>, <c>failed</c>, <c>canceled</c>.</param>
public sealed record StripeRefund(string Id, string Status, long Cents, string? PaymentIntentId, string? FailureReason, IReadOnlyDictionary<string, string> Metadata);

/// <summary>Stato di un conto collegato.</summary>
public sealed record StripeAccountInfo(string Id, bool ChargesEnabled, bool PayoutsEnabled, bool DetailsSubmitted, bool Disabled);

/// <summary>Evento del webhook già verificato con la firma.</summary>
/// <param name="Account">Conto collegato da cui arriva; null per gli eventi della piattaforma.</param>
/// <param name="ObjectId">Id dell'oggetto dell'evento (pagamento, rimborso, contestazione, conto…), da rileggere da Stripe.</param>
/// <param name="Json">Corpo dell'evento, da salvare.</param>
public sealed record StripeEventEnvelope(string Id, string Type, string? Account, string? ObjectId, string Json);

/// <summary>Contestazione di un pagamento (chargeback).</summary>
/// <param name="Status"><c>needs_response</c>, <c>under_review</c>, <c>won</c>, <c>lost</c>…</param>
/// <param name="FeeCents">Costo della contestazione addebitato da Stripe.</param>
public sealed record StripeDispute(string Id, string Status, long Cents, long FeeCents, string? ChargeId, string? PaymentIntentId);

/// <summary>Errore di Stripe tradotto per l'applicazione.</summary>
/// <param name="Code">Codice dell'errore Stripe (<c>card_declined</c>, <c>authentication_required</c>…).</param>
/// <param name="IsCardError">Rifiuto della carta o della banca, non un nostro errore.</param>
/// <param name="IsUnavailable">Stripe non risponde o è temporaneamente non disponibile.</param>
/// <param name="IntentId">Pagamento creato comunque (rifiuto della carta su un addebito senza il cliente).</param>
public sealed class StripeGatewayException(string message, string? code, bool isCardError, bool isUnavailable, string? intentId = null, Exception? inner = null)
	: Exception(message, inner)
{
	public string? Code { get; } = code;
	public bool IsCardError { get; } = isCardError;
	public bool IsUnavailable { get; } = isUnavailable;
	public string? IntentId { get; } = intentId;

	/// <summary>La banca chiede la conferma del cliente (3D Secure): serve un link di pagamento.</summary>
	public bool RequiresAuthentication => Code is "authentication_required";
}

/// <summary>
/// Chiamate a Stripe. Tutto ciò che riguarda Stripe passa da qui, così i servizi non dipendono dall'SDK. Con
/// <see cref="IsConfigured"/> falso (chiavi mancanti) i pagamenti online non sono attivi.
/// </summary>
public interface IStripeGateway
{
	bool IsConfigured { get; }

	/// <summary>Chiave pubblica per il front (Stripe.js).</summary>
	string? PublishableKey { get; }

	// ----- Collegamento dei conti -----

	/// <summary>Scambia il codice OAuth con l'id del conto collegato.</summary>
	Task<string> ConnectAsync(string code, CancellationToken ct = default);

	/// <summary>Toglie a Summer Booking l'accesso al conto.</summary>
	Task DeauthorizeAsync(string accountId, CancellationToken ct = default);

	Task<StripeAccountInfo> GetAccountAsync(string accountId, CancellationToken ct = default);

	// ----- Pagamenti -----

	Task<StripeIntent> CreateIntentAsync(StripeIntentRequest request, CancellationToken ct = default);

	/// <param name="account">Conto collegato per i pagamenti diretti; null per quelli sulla piattaforma.</param>
	Task<StripeIntent> GetIntentAsync(string intentId, string? account, CancellationToken ct = default);

	/// <summary>Incassa l'importo bloccato (tutto, o <paramref name="cents"/>).</summary>
	Task<StripeIntent> CaptureAsync(string intentId, string? account, long? cents, string idempotencyKey, CancellationToken ct = default);

	/// <summary>Annulla un pagamento aperto o libera un importo bloccato.</summary>
	Task<StripeIntent> CancelIntentAsync(string intentId, string? account, CancellationToken ct = default);

	// ----- Carte salvate (sulla piattaforma) -----

	Task<string> CreateCustomerAsync(string? email, string? name, IReadOnlyDictionary<string, string> metadata, string idempotencyKey, CancellationToken ct = default);

	/// <summary>Salvataggio della carta per addebiti senza il cliente presente.</summary>
	Task<StripeSetup> CreateSetupAsync(string customerId, IReadOnlyDictionary<string, string> metadata, string idempotencyKey, CancellationToken ct = default);

	Task<StripeSetup> GetSetupAsync(string setupIntentId, CancellationToken ct = default);

	Task<StripeCard?> GetCardAsync(string paymentMethodId, CancellationToken ct = default);

	Task<IReadOnlyList<StripeCard>> ListCardsAsync(string customerId, CancellationToken ct = default);

	Task DetachCardAsync(string paymentMethodId, CancellationToken ct = default);

	/// <summary>Cancella il cliente su Stripe con tutte le sue carte; un cliente che non c'è più non è un errore.</summary>
	Task DeleteCustomerAsync(string customerId, CancellationToken ct = default);

	// ----- Rimborsi e contestazioni -----

	/// <param name="reverseTransfer">Pagamento sulla piattaforma: la parte girata allo stabilimento torna indietro.</param>
	/// <param name="refundFee">Anche la commissione torna al cliente.</param>
	Task<StripeRefund> RefundAsync(
		string intentId, string? account, long cents, bool reverseTransfer, bool refundFee, IReadOnlyDictionary<string, string> metadata,
		string idempotencyKey, CancellationToken ct = default);

	Task<StripeRefund> GetRefundAsync(string refundId, string? account, CancellationToken ct = default);

	/// <summary>Rimborsi di un pagamento (anche quelli fatti dalla dashboard di Stripe).</summary>
	Task<IReadOnlyList<StripeRefund>> ListRefundsAsync(string intentId, string? account, CancellationToken ct = default);

	Task<StripeDispute> GetDisputeAsync(string disputeId, string? account, CancellationToken ct = default);

	/// <summary>Riprende dallo stabilimento una parte di quanto gli è stato girato (contestazione persa).</summary>
	Task ReverseTransferAsync(string chargeId, long cents, string idempotencyKey, CancellationToken ct = default);

	/// <summary>Gira di nuovo allo stabilimento (contestazione vinta).</summary>
	Task TransferAsync(string account, long cents, string? sourceChargeId, string idempotencyKey, CancellationToken ct = default);

	// ----- Webhook -----

	/// <summary>Verifica la firma con i segreti della piattaforma e dei conti collegati; null se non è valida.</summary>
	StripeEventEnvelope? VerifyEvent(string body, string? signature);
}
