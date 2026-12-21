namespace Module.Payment.Domain.Enums;

/// <summary>
/// Da dove arriva un pagamento online, per la commissione di Summer Booking. I tavoli usano il link di pagamento, l'app
/// usa il sito.
/// </summary>
public enum CommissionChannel
{
	BeachSite = 0,
	BeachIframe = 1,
	ServicesSite = 2,
	ServicesIframe = 3,
	PaymentLink = 4
}
