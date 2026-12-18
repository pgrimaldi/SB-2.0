namespace Shared.Contracts.Payment;

/// <summary>
/// Metodi di pagamento dei movimenti, come codici delle API. I primi quattro si scelgono a mano nel gestionale
/// (<c>credit_card</c> è la carta al POS in spiaggia); gli altri li scrive il programma: tessera prepagata, carta online
/// (anche Apple Pay e Google Pay), PayPal, Klarna, Satispay.
/// </summary>
public static class PaymentModeCodes
{
	public const string Cash = "cash";
	public const string CreditCard = "credit_card";
	public const string BankTransfer = "bank_transfer";
	public const string Other = "other";
	public const string PrepaidCard = "prepaid_card";
	public const string OnlineCard = "online_card";
	public const string Paypal = "paypal";
	public const string Klarna = "klarna";
	public const string Satispay = "satispay";

	/// <summary>Metodi che il gestore sceglie a mano registrando un incasso.</summary>
	public static readonly IReadOnlySet<string> Manual = new HashSet<string>(StringComparer.Ordinal) { Cash, CreditCard, BankTransfer, Other };
}
