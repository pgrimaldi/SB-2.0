namespace Module.Payment.Application.Dtos;

/// <summary>Impostazioni dei pagamenti dello stabilimento.</summary>
/// <param name="AvailableOnlineMethods">Metodi online decisi da Summer Booking (card, apple_pay, google_pay, paypal, klarna, satispay).</param>
/// <param name="DisabledOnlineMethods">Quelli che lo stabilimento ha spento.</param>
/// <param name="ConsumptionVatRate">Aliquota IVA % dei consumi delle casse esterne che arrivano senza aliquota.</param>
/// <param name="Version">Da rimandare in <c>If-Match</c> per salvare.</param>
public sealed record PaymentSettingsDto(
	IReadOnlyList<string> AvailableOnlineMethods, IReadOnlyList<string> DisabledOnlineMethods, decimal ConsumptionVatRate, string Version);

public sealed record SavePaymentSettingsRequest(IReadOnlyList<string> DisabledOnlineMethods, decimal ConsumptionVatRate);

/// <summary>Commissione di un canale: percentuale e fisso in euro; esente = Summer Booking non prende niente.</summary>
public sealed record ChannelCommissionDto(decimal Rate, decimal FixedFee, bool Exempt);

/// <summary>
/// Commissioni di uno stabilimento per canale, gestite dal systemadmin. I tavoli usano il link di pagamento, l'app il
/// sito.
/// </summary>
public sealed record CommissionSettingsDto(
	Guid PropertyId, ChannelCommissionDto BeachSite, ChannelCommissionDto BeachIframe, ChannelCommissionDto ServicesSite,
	ChannelCommissionDto ServicesIframe, ChannelCommissionDto PaymentLink, string Version);

public sealed record SaveCommissionSettingsRequest(
	ChannelCommissionDto BeachSite, ChannelCommissionDto BeachIframe, ChannelCommissionDto ServicesSite, ChannelCommissionDto ServicesIframe,
	ChannelCommissionDto PaymentLink);
