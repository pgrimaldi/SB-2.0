using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Un pagamento online su Stripe: un PaymentIntent (incasso o blocco dell'importo) oppure, per la carta a garanzia, la
/// carta salvata in attesa del blocco. Il cliente paga <see cref="Amount"/> più la commissione
/// (<see cref="ApplicationFeeAmount"/>); allo stabilimento va <see cref="Amount"/>.
/// </summary>
public sealed class Charge : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public Guid PropertyId { get; private set; }
	public long? ConnectedAccountId { get; private set; }
	public ConnectedAccount? ConnectedAccount { get; private set; }
	public string? StripeAccountIdSnapshot { get; private set; }
	public Guid? ReservationPublicId { get; private set; }
	public TransactionSubject? SubjectKind { get; private set; }
	public OnlinePaymentType PaymentType { get; private set; }
	public SalesChannel SalesChannel { get; private set; }
	public ChargeStatus Status { get; private set; }
	public string? StripeStatus { get; private set; }
	public string? StripePaymentIntentId { get; private set; }
	public string? StripeChargeId { get; private set; }

	/// <summary>
	/// Pagamenti del vecchio gestionale: riferimento Stripe che non è un pagamento (link <c>plink_…</c>, sessione <c>cs_…</c>).
	/// </summary>
	public string? StripeLegacyReference { get; private set; }

	/// <remarks>Colonna generata (GENERATED ALWAYS ... STORED): di sola lettura, PostgreSQL rifiuta un valore esplicito.</remarks>
	public decimal GrossAmount { get; private set; }

	public decimal PaidAmount { get; private set; }
	public decimal HoldAmount { get; private set; }
	public decimal PendingAmount { get; private set; }

	/// <summary>Commissione di Summer Booking, pagata dal cliente in aggiunta all'importo.</summary>
	public decimal ApplicationFeeAmount { get; private set; }

	public string Currency { get; private set; } = null!;
	public Guid? CustomerPublicId { get; private set; }
	public DateTime OccurredAt { get; private set; }
	public DateTime? CapturedAt { get; private set; }
	public DateTime? CanceledAt { get; private set; }

	/// <summary>Importo che spetta allo stabilimento, senza commissione.</summary>
	public decimal Amount { get; private set; }

	public ChargeRouting Routing { get; private set; }
	public CommissionChannel Channel { get; private set; }

	/// <summary>Acconto della prenotazione invece di saldo.</summary>
	public bool IsDeposit { get; private set; }

	/// <summary>Metodo usato dal cliente come lo chiama Stripe (<c>card</c>, <c>paypal</c>, <c>klarna</c>, <c>satispay</c>).</summary>
	public string? PaymentMethodType { get; private set; }

	public string? StripeCustomerId { get; private set; }

	/// <summary>Carta salvata usata per i blocchi e gli addebiti senza il cliente presente.</summary>
	public string? StripePaymentMethodId { get; private set; }

	public string? StripeSetupIntentId { get; private set; }

	/// <summary>Account del cliente registrato, per le carte salvate.</summary>
	public Guid? CustomerAccountId { get; private set; }

	/// <summary>Carta a garanzia: quando bloccare l'importo.</summary>
	public DateTime? HoldAt { get; private set; }

	/// <summary>Il blocco sulla carta vale fino a questo momento (lo dice Stripe).</summary>
	public DateTime? CaptureBefore { get; private set; }

	/// <summary>Il blocco si libera da solo dopo questo momento, se il gestore non lo trattiene.</summary>
	public DateTime? ReleaseAt { get; private set; }

	public decimal RefundedAmount { get; private set; }
	public string? FailureCode { get; private set; }
	public long? RequestLinkId { get; private set; }

	public string? BookingNumberSnapshot { get; private set; }
	public string? SpotLabelsSnapshot { get; private set; }
	public string? CustomerNameSnapshot { get; private set; }
	public string? CustomerEmailSnapshot { get; private set; }
	public string? PropertyNameSnapshot { get; private set; }
	public string? PropertyCitySnapshot { get; private set; }
	public DateOnly? StayFrom { get; private set; }
	public DateOnly? StayTo { get; private set; }

	/// <summary>Lingua del cliente per le email (codice di due lettere).</summary>
	public string? Language { get; private set; }

	/// <summary>Versione della riga (<c>xmin</c>): webhook e gestionale possono toccare lo stesso pagamento.</summary>
	public uint Version { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<Refund> Refunds { get; private set; } = new List<Refund>();

	private Charge() { }

	/// <summary>Totale pagato dal cliente: importo più commissione.</summary>
	public decimal Total => Amount + ApplicationFeeAmount;

	/// <summary>Quanto si può ancora rimborsare della parte dello stabilimento.</summary>
	public decimal RefundableAmount => Status is ChargeStatus.Succeeded or ChargeStatus.PartiallyRefunded
		? Math.Max(0, Amount - RefundedAmount)
		: 0;

	/// <summary>Pagamento ancora aperto: il cliente può ancora pagare o il blocco può ancora partire.</summary>
	public bool IsOpen => Status is ChargeStatus.Pending or ChargeStatus.CardSaved;

	public static Charge Open(ChargeOpening o) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = o.PropertyId,
		ConnectedAccountId = o.ConnectedAccountId,
		StripeAccountIdSnapshot = o.StripeAccountId,
		ReservationPublicId = o.ReservationId,
		SubjectKind = o.Subject,
		PaymentType = o.Type,
		SalesChannel = o.Channel is CommissionChannel.BeachIframe or CommissionChannel.ServicesIframe ? SalesChannel.Iframe : SalesChannel.RedirectCheckout,
		Channel = o.Channel,
		Routing = o.Routing,
		Status = ChargeStatus.Pending,
		Amount = o.Amount,
		ApplicationFeeAmount = o.Commission,
		PendingAmount = o.Amount + o.Commission,
		IsDeposit = o.IsDeposit,
		Currency = o.Currency,
		CustomerPublicId = o.CustomerId,
		CustomerAccountId = o.CustomerAccountId,
		RequestLinkId = o.RequestLinkId,
		OccurredAt = o.Now,
		HoldAt = o.HoldAt,
		ReleaseAt = o.ReleaseAt,
		BookingNumberSnapshot = o.Labels.BookingNumber,
		SpotLabelsSnapshot = o.Labels.SpotLabels,
		CustomerNameSnapshot = o.Labels.CustomerName,
		CustomerEmailSnapshot = o.CustomerEmail,
		PropertyNameSnapshot = o.PropertyName,
		PropertyCitySnapshot = o.PropertyCity,
		StayFrom = o.StayFrom,
		StayTo = o.StayTo,
		Language = o.Language,
	};

	/// <summary>Il pagamento sul circuito è stato creato.</summary>
	public void AttachIntent(string intentId, string stripeStatus, string? customerId)
	{
		StripePaymentIntentId = intentId;
		StripeStatus = stripeStatus;
		StripeCustomerId ??= customerId;
	}

	/// <summary>Salvataggio della carta a garanzia avviato.</summary>
	public void AttachSetup(string setupIntentId, string customerId)
	{
		StripeSetupIntentId = setupIntentId;
		StripeCustomerId = customerId;
	}

	/// <summary>Carta salvata da un altro pagamento della stessa prenotazione (caparra dei tavoli): il blocco partirà a <see cref="HoldAt"/>.</summary>
	public bool UseCard(string customerId, string paymentMethodId)
	{
		if (Status != ChargeStatus.Pending || StripePaymentMethodId is not null)
			return false;
		StripeCustomerId = customerId;
		return CardSaved(paymentMethodId);
	}

	/// <summary>Carta a garanzia salvata: il blocco partirà a <see cref="HoldAt"/>.</summary>
	public bool CardSaved(string paymentMethodId)
	{
		if (Status != ChargeStatus.Pending)
			return false;
		StripePaymentMethodId = paymentMethodId;
		Status = ChargeStatus.CardSaved;
		return true;
	}

	/// <summary>Nuovo blocco sulla carta salvata (garanzia): il pagamento precedente non vale più.</summary>
	public void RestartHold(string intentId)
	{
		StripePaymentIntentId = intentId;
		Status = ChargeStatus.Pending;
		FailureCode = null;
	}

	/// <summary>Importo bloccato sulla carta. Falso se era già registrato.</summary>
	public bool Authorize(decimal amount, DateTime? captureBefore, string? methodType, string? paymentMethodId, string stripeStatus)
	{
		StripeStatus = stripeStatus;
		if (Status is not (ChargeStatus.Pending or ChargeStatus.CardSaved))
			return false;
		Status = ChargeStatus.Authorized;
		HoldAmount = amount;
		PendingAmount = 0;
		CaptureBefore = captureBefore;
		PaymentMethodType = methodType ?? PaymentMethodType;
		StripePaymentMethodId = paymentMethodId ?? StripePaymentMethodId;
		return true;
	}

	/// <summary>Incasso riuscito. Falso se era già registrato (webhook arrivato due volte o insieme alla risposta del circuito).</summary>
	public bool Succeed(decimal received, string? stripeChargeId, string? methodType, string? paymentMethodId, string stripeStatus, DateTime at)
	{
		StripeStatus = stripeStatus;
		if (Status is ChargeStatus.Succeeded or ChargeStatus.Refunded or ChargeStatus.PartiallyRefunded)
			return false;
		Status = ChargeStatus.Succeeded;
		PaidAmount = received;
		// incassata una parte del blocco: la commissione resta intera, il resto è dello stabilimento
		if (received < Total)
			Amount = Math.Max(0, received - ApplicationFeeAmount);
		HoldAmount = 0;
		PendingAmount = 0;
		StripeChargeId = stripeChargeId ?? StripeChargeId;
		PaymentMethodType = methodType ?? PaymentMethodType;
		StripePaymentMethodId = paymentMethodId ?? StripePaymentMethodId;
		CapturedAt = at;
		return true;
	}

	/// <summary>Pagamento non riuscito o blocco rifiutato. Falso se il pagamento era già chiuso.</summary>
	public bool Fail(string? code, string stripeStatus)
	{
		StripeStatus = stripeStatus;
		if (Status is not (ChargeStatus.Pending or ChargeStatus.CardSaved))
			return false;
		Status = ChargeStatus.Failed;
		FailureCode = code;
		PendingAmount = 0;
		return true;
	}

	/// <summary>Pagamento annullato o blocco liberato (anche scaduto). Falso se era già chiuso.</summary>
	public bool Cancel(DateTime at, string stripeStatus)
	{
		StripeStatus = stripeStatus;
		if (Status is not (ChargeStatus.Pending or ChargeStatus.CardSaved or ChargeStatus.Authorized))
			return false;
		Status = ChargeStatus.Canceled;
		HoldAmount = 0;
		PendingAmount = 0;
		CanceledAt = at;
		return true;
	}

	/// <summary>Stato letto dal circuito senza un esito definitivo (es. carta rifiutata, il cliente può riprovare).</summary>
	public void Observe(string stripeStatus, string? failureCode)
	{
		StripeStatus = stripeStatus;
		FailureCode = failureCode ?? FailureCode;
	}

	/// <summary>Rimborso accettato dal circuito (o tornato indietro, con importo negativo).</summary>
	public void AddRefunded(decimal amount)
	{
		RefundedAmount = Math.Max(0, RefundedAmount + amount);
		if (Status is ChargeStatus.Succeeded or ChargeStatus.PartiallyRefunded or ChargeStatus.Refunded)
			Status = RefundedAmount <= 0 ? ChargeStatus.Succeeded
				: RefundedAmount >= PaidAmount ? ChargeStatus.Refunded
				: ChargeStatus.PartiallyRefunded;
	}

	/// <summary>Il blocco della garanzia si sposta (date della prenotazione cambiate).</summary>
	public void Reschedule(DateTime? holdAt, DateTime? releaseAt)
	{
		HoldAt = holdAt;
		ReleaseAt = releaseAt;
	}
}

/// <summary>Dati per aprire un pagamento online.</summary>
public sealed record ChargeOpening(
	Guid PropertyId, long? ConnectedAccountId, string StripeAccountId, Guid? ReservationId, TransactionSubject? Subject, OnlinePaymentType Type,
	CommissionChannel Channel, ChargeRouting Routing, decimal Amount, decimal Commission, bool IsDeposit, string Currency, Guid? CustomerId,
	Guid? CustomerAccountId, long? RequestLinkId, DateTime Now, DateTime? HoldAt, DateTime? ReleaseAt, EntryLabels Labels, string? CustomerEmail,
	string? PropertyName, string? PropertyCity, DateOnly? StayFrom, DateOnly? StayTo, string? Language);
