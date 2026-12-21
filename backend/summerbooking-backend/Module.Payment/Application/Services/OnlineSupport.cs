using Microsoft.Extensions.Options;
using Module.Payment.Application.Abstractions;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>Commissione e conto su cui passa un pagamento online.</summary>
/// <param name="Commission">Commissione di Summer Booking pagata dal cliente in aggiunta all'importo.</param>
public sealed record OnlineQuote(ConnectedAccount Account, CommissionChannel Channel, ChargeRouting Routing, decimal Amount, decimal Commission)
{
	public decimal Total => Amount + Commission;
}

/// <summary>
/// Regole comuni dei pagamenti online: conto Stripe dello stabilimento, commissione per canale (calcolata dal server, mai dal
/// front), metodi offerti, conversione in centesimi.
/// </summary>
public sealed class OnlineSupport
{
	private readonly IOnlinePaymentRepository _online;
	private readonly IPaymentSettingsRepository _settings;
	private readonly IStripeGateway _stripe;
	private readonly OnlinePaymentOptions _options;

	public OnlineSupport(IOnlinePaymentRepository online, IPaymentSettingsRepository settings, IStripeGateway stripe, IOptions<OnlinePaymentOptions> options)
	{
		_online = online;
		_settings = settings;
		_stripe = stripe;
		_options = options.Value;
	}

	public IStripeGateway Stripe => _stripe;

	/// <summary>Conto che può incassare per lo stabilimento; null se Stripe non è configurato o il conto manca.</summary>
	public async Task<ConnectedAccount?> AccountAsync(Guid propertyId, CancellationToken ct)
		=> _stripe.IsConfigured && await _online.FindActiveAccountAsync(propertyId, ct) is { } account ? account : null;

	public async Task<ConnectedAccount> RequireAccountAsync(Guid propertyId, CancellationToken ct)
		=> await AccountAsync(propertyId, ct) ?? throw DomainException.Unprocessable(PaymentErrors.OnlineUnavailable);

	/// <summary>Commissione sul canale: esente = pagamento diretto sul conto dello stabilimento, senza commissione.</summary>
	public async Task<OnlineQuote> QuoteAsync(ConnectedAccount account, CommissionChannel channel, decimal amount, CancellationToken ct)
	{
		var setting = await _settings.FindCommissionAsync(account.PropertyId, ct);
		var commission = setting?.For(channel) ?? ChannelCommission.Default;
		return commission.Exempt
			? new OnlineQuote(account, channel, ChargeRouting.Direct, amount, 0)
			: new OnlineQuote(account, channel, ChargeRouting.Destination, amount, commission.On(amount));
	}

	/// <summary>Commissione senza conto (anteprima prima di pagare).</summary>
	public async Task<decimal> CommissionAsync(Guid propertyId, CommissionChannel channel, decimal amount, CancellationToken ct)
	{
		var setting = await _settings.FindCommissionAsync(propertyId, ct);
		return (setting?.For(channel) ?? ChannelCommission.Default).On(amount);
	}

	/// <summary>Metodi online offerti dallo stabilimento: quelli decisi da Summer Booking meno quelli spenti dal gestore.</summary>
	public async Task<IReadOnlyList<string>> MethodsAsync(Guid propertyId, CancellationToken ct)
	{
		var disabled = (await _settings.FindSettingsAsync(propertyId, ct))?.DisabledOnlineMethods ?? [];
		return _options.Methods
			.Where(m => Codes.TryParse<OnlineMethod>(m, out var method) && !disabled.Contains(method))
			.Distinct()
			.ToList();
	}

	/// <summary>
	/// Annulla i link di pagamento in attesa della prenotazione (nuovo link, incasso in cassa, prenotazione annullata) e
	/// chiude su Stripe i loro pagamenti aperti, così non si possono più pagare. Un link di gruppo con una quota della
	/// prenotazione si annulla tutto: l'importo non sarebbe più quello giusto.
	/// </summary>
	public async Task<int> CancelLinksAsync(Guid propertyId, Guid reservationId, DateTime now, CancellationToken ct)
	{
		var links = await _online.ListPendingLinksAsync(propertyId, reservationId, ct);
		foreach (var link in links)
		{
			link.Cancel(now);
			if (link.ChargeId is { } chargeId && await _online.FindChargeByIdAsync(chargeId, ct) is { Status: ChargeStatus.Pending } charge)
			{
				if (charge.StripePaymentIntentId is { } intentId && _stripe.IsConfigured)
				{
					try
					{
						await _stripe.CancelIntentAsync(intentId, AccountFor(charge), ct);
					}
					catch (StripeGatewayException)
					{
						// già pagato nel frattempo: lo dirà il webhook (incasso arrivato dopo l'annullo)
						continue;
					}
				}
				charge.Cancel(now, StripeStatuses.Canceled);
			}
		}
		if (links.Count > 0)
			await _online.TrySaveChangesAsync(ct);
		return links.Count;
	}

	/// <summary>Metodi offerti che passano dalla carta su Stripe.</summary>
	public static readonly IReadOnlySet<string> CardMethods =
		new HashSet<string> { Codes.Of(OnlineMethod.Card), Codes.Of(OnlineMethod.ApplePay), Codes.Of(OnlineMethod.GooglePay) };

	private static readonly IReadOnlySet<string> OnlineMethodCodes = Enum.GetValues<OnlineMethod>().Select(m => Codes.Of(m)).ToHashSet();

	/// <summary>Tipi di metodo Stripe per i metodi offerti: Apple Pay e Google Pay passano dalla carta.</summary>
	public static IReadOnlyList<string> StripeTypes(IReadOnlyList<string> methods, bool cardOnly)
	{
		var types = new List<string>();
		if (methods.Any(CardMethods.Contains))
			types.Add(StripeMethodTypes.Card);
		if (!cardOnly)
			types.AddRange(methods.Where(m => !CardMethods.Contains(m) && OnlineMethodCodes.Contains(m)));
		return types;
	}

	/// <summary>Metodo del registro per il tipo di metodo Stripe usato dal cliente.</summary>
	public static PaymentMode ModeOf(string? methodType) => methodType switch
	{
		StripeMethodTypes.Paypal => PaymentMode.Paypal,
		StripeMethodTypes.Klarna => PaymentMode.Klarna,
		StripeMethodTypes.Satispay => PaymentMode.Satispay,
		_ => PaymentMode.OnlineCard,
	};

	public static CommissionChannel Channel(bool iframe, bool servicesOnly)
		=> (iframe, servicesOnly) switch
		{
			(true, true) => CommissionChannel.ServicesIframe,
			(true, false) => CommissionChannel.BeachIframe,
			(false, true) => CommissionChannel.ServicesSite,
			_ => CommissionChannel.BeachSite,
		};

	public static long Cents(decimal euros) => (long)decimal.Round(euros * 100m, 0, MidpointRounding.AwayFromZero);

	public static decimal Euros(long cents) => cents / 100m;

	/// <summary>Conto da indicare nelle chiamate a Stripe: quello dello stabilimento per i pagamenti diretti, altrimenti nessuno.</summary>
	public static string? AccountFor(Charge charge) => charge.Routing == ChargeRouting.Direct ? charge.StripeAccountIdSnapshot : null;

	/// <summary>Errore di Stripe per chi chiama l'API: non disponibile (503) o rifiuto della carta (422).</summary>
	public static DomainException ToDomain(StripeGatewayException ex)
		=> ex.IsCardError
			? DomainException.Unprocessable(PaymentErrors.CardDeclined, new Dictionary<string, object?> { ["reason"] = ex.Code })
			: new DomainException(PaymentErrors.StripeUnavailable, 503);

	public static Dictionary<string, string> Metadata(Charge charge) => new()
	{
		["charge_id"] = charge.PublicId.ToString(),
		["property_id"] = charge.PropertyId.ToString(),
		["reservation_id"] = charge.ReservationPublicId?.ToString() ?? "",
		["booking_number"] = charge.BookingNumberSnapshot ?? "",
		["type"] = Codes.Of(charge.PaymentType),
	};

	/// <summary>Descrizione del pagamento su Stripe: nome dello stabilimento e numero della prenotazione.</summary>
	public static string Description(Charge charge)
		=> string.Join(" - ", new[] { charge.PropertyNameSnapshot, charge.BookingNumberSnapshot is { } n ? $"#{n}" : null }.Where(s => !string.IsNullOrEmpty(s)));
}
