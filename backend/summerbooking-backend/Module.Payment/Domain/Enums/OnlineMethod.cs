namespace Module.Payment.Domain.Enums;

/// <summary>
/// Metodo con cui il cliente paga online. L'elenco dei metodi offerti lo decide Summer Booking; lo stabilimento può
/// spegnerne alcuni.
/// </summary>
public enum OnlineMethod
{
	Card = 0,
	ApplePay = 1,
	GooglePay = 2,
	Paypal = 3,
	Klarna = 4,
	Satispay = 5
}
