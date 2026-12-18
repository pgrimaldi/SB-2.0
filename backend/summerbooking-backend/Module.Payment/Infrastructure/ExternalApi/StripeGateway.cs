using Microsoft.Extensions.Options;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Services;
using Stripe;

namespace Module.Payment.Infrastructure.ExternalApi;

/// <summary>
/// <see cref="IStripeGateway"/> con Stripe.net. La versione dell'API Stripe è quella fissata dalla versione dell'SDK. I
/// pagamenti sulla piattaforma girano l'importo allo stabilimento (<c>transfer_data</c>) trattenendo la commissione; quelli
/// diretti passano con l'intestazione <c>Stripe-Account</c> del conto collegato.
/// </summary>
public sealed class StripeGateway : IStripeGateway
{
	private readonly StripeOptions _options;
	private readonly IStripeClient? _client;

	public StripeGateway(IOptions<StripeOptions> options)
	{
		_options = options.Value;
		if (!string.IsNullOrWhiteSpace(_options.SecretKey))
			_client = new StripeClient(apiKey: _options.SecretKey, clientId: _options.ClientId);
	}

	public bool IsConfigured => _client is not null;

	public string? PublishableKey => _options.PublishableKey;

	private IStripeClient Client => _client ?? throw new StripeGatewayException("Stripe non configurato.", null, false, true);

	private static RequestOptions On(string? account, string? idempotencyKey = null)
		=> new() { StripeAccount = account, IdempotencyKey = idempotencyKey };

	// ----- Collegamento -----

	public Task<string> ConnectAsync(string code, CancellationToken ct = default) => CallAsync(async () =>
	{
		var token = await new OAuthTokenService(Client).CreateAsync(new OAuthTokenCreateOptions { GrantType = "authorization_code", Code = code }, cancellationToken: ct);
		return token.StripeUserId;
	});

	public Task DeauthorizeAsync(string accountId, CancellationToken ct = default) => CallAsync(async () =>
	{
		await new OAuthTokenService(Client).DeauthorizeAsync(
			new OAuthDeauthorizeOptions { ClientId = _options.ClientId, StripeUserId = accountId }, cancellationToken: ct);
		return true;
	});

	public Task<StripeAccountInfo> GetAccountAsync(string accountId, CancellationToken ct = default) => CallAsync(async () =>
	{
		var a = await new AccountService(Client).GetAsync(accountId, cancellationToken: ct);
		return new StripeAccountInfo(a.Id, a.ChargesEnabled, a.PayoutsEnabled, a.DetailsSubmitted, a.Requirements?.DisabledReason is not null);
	});

	// ----- Pagamenti -----

	public Task<StripeIntent> CreateIntentAsync(StripeIntentRequest r, CancellationToken ct = default) => CallAsync(async () =>
	{
		var options = new PaymentIntentCreateOptions
		{
			Amount = r.Cents,
			Currency = r.Currency.ToLowerInvariant(),
			CaptureMethod = r.ManualCapture ? StripeValues.CaptureManual : StripeValues.CaptureAutomatic,
			Description = r.Description,
			ReceiptEmail = r.ReceiptEmail,
			Metadata = r.Metadata.ToDictionary(),
			Customer = r.Direct ? null : r.CustomerId,
			PaymentMethod = r.PaymentMethodId,
			Expand = ["latest_charge"],
		};
		if (r.OffSession)
		{
			options.OffSession = true;
			options.Confirm = true;
			options.AllowedPaymentMethodTypes = [StripeMethodTypes.Card];
		}
		else
		{
			options.AllowedPaymentMethodTypes = [.. r.MethodTypes];
			if (r.SaveCard && !r.Direct)
				options.SetupFutureUsage = StripeValues.OffSession;
		}
		if (!r.Direct)
		{
			options.TransferData = new PaymentIntentTransferDataOptions { Destination = r.ConnectedAccount };
			if (r.FeeCents > 0)
				options.ApplicationFeeAmount = r.FeeCents;
		}
		var intent = await new PaymentIntentService(Client).CreateAsync(options, On(r.Direct ? r.ConnectedAccount : null, r.IdempotencyKey), ct);
		return Map(intent);
	});

	public Task<StripeIntent> GetIntentAsync(string intentId, string? account, CancellationToken ct = default) => CallAsync(async ()
		=> Map(await new PaymentIntentService(Client).GetAsync(intentId, new PaymentIntentGetOptions { Expand = ["latest_charge"] }, On(account), ct)));

	public Task<StripeIntent> CaptureAsync(string intentId, string? account, long? cents, string idempotencyKey, CancellationToken ct = default) => CallAsync(async ()
		=> Map(await new PaymentIntentService(Client).CaptureAsync(intentId,
			new PaymentIntentCaptureOptions { AmountToCapture = cents, Expand = ["latest_charge"] }, On(account, idempotencyKey), ct)));

	public Task<StripeIntent> CancelIntentAsync(string intentId, string? account, CancellationToken ct = default) => CallAsync(async ()
		=> Map(await new PaymentIntentService(Client).CancelAsync(intentId, new PaymentIntentCancelOptions(), On(account), ct)));

	// ----- Carte salvate -----

	public Task<string> CreateCustomerAsync(string? email, string? name, IReadOnlyDictionary<string, string> metadata, string idempotencyKey, CancellationToken ct = default)
		=> CallAsync(async () => (await new CustomerService(Client).CreateAsync(
			new CustomerCreateOptions { Email = email, Name = name, Metadata = metadata.ToDictionary() }, On(null, idempotencyKey), ct)).Id);

	public Task<StripeSetup> CreateSetupAsync(string customerId, IReadOnlyDictionary<string, string> metadata, string idempotencyKey, CancellationToken ct = default)
		=> CallAsync(async () => Map(await new SetupIntentService(Client).CreateAsync(new SetupIntentCreateOptions
		{
			Customer = customerId,
			Usage = StripeValues.OffSession,
			AllowedPaymentMethodTypes = [StripeMethodTypes.Card],
			Metadata = metadata.ToDictionary(),
		}, On(null, idempotencyKey), ct)));

	public Task<StripeSetup> GetSetupAsync(string setupIntentId, CancellationToken ct = default)
		=> CallAsync(async () => Map(await new SetupIntentService(Client).GetAsync(setupIntentId, cancellationToken: ct)));

	public Task<StripeCard?> GetCardAsync(string paymentMethodId, CancellationToken ct = default) => CallAsync(async ()
		=> Card(await new PaymentMethodService(Client).GetAsync(paymentMethodId, cancellationToken: ct)));

	public Task<IReadOnlyList<StripeCard>> ListCardsAsync(string customerId, CancellationToken ct = default) => CallAsync(async () =>
	{
		var list = await new CustomerPaymentMethodService(Client).ListAsync(customerId,
			new CustomerPaymentMethodListOptions { Type = StripeMethodTypes.Card, Limit = 100 }, cancellationToken: ct);
		return (IReadOnlyList<StripeCard>)list.Data.Select(Card).OfType<StripeCard>().ToList();
	});

	public Task DetachCardAsync(string paymentMethodId, CancellationToken ct = default) => CallAsync(async () =>
	{
		await new PaymentMethodService(Client).DetachAsync(paymentMethodId, cancellationToken: ct);
		return true;
	});

	public Task DeleteCustomerAsync(string customerId, CancellationToken ct = default) => CallAsync(async () =>
	{
		try
		{
			await new CustomerService(Client).DeleteAsync(customerId, cancellationToken: ct);
		}
		catch (StripeException ex) when (ex.StripeError?.Code == "resource_missing")
		{
			// già cancellato
		}
		return true;
	});

	// ----- Rimborsi e contestazioni -----

	public Task<StripeRefund> RefundAsync(
		string intentId, string? account, long cents, bool reverseTransfer, bool refundFee, IReadOnlyDictionary<string, string> metadata,
		string idempotencyKey, CancellationToken ct = default) => CallAsync(async () =>
	{
		var options = new RefundCreateOptions { PaymentIntent = intentId, Amount = cents, Metadata = metadata.ToDictionary() };
		if (account is null)
		{
			options.ReverseTransfer = reverseTransfer;
			options.RefundApplicationFee = refundFee;
		}
		return Map(await new RefundService(Client).CreateAsync(options, On(account, idempotencyKey), ct));
	});

	public Task<StripeRefund> GetRefundAsync(string refundId, string? account, CancellationToken ct = default)
		=> CallAsync(async () => Map(await new RefundService(Client).GetAsync(refundId, null, On(account), ct)));

	public Task<IReadOnlyList<StripeRefund>> ListRefundsAsync(string intentId, string? account, CancellationToken ct = default) => CallAsync(async () =>
	{
		var list = await new RefundService(Client).ListAsync(new RefundListOptions { PaymentIntent = intentId, Limit = 100 }, On(account), ct);
		return (IReadOnlyList<StripeRefund>)list.Data.Select(Map).ToList();
	});

	public Task<StripeDispute> GetDisputeAsync(string disputeId, string? account, CancellationToken ct = default) => CallAsync(async () =>
	{
		var d = await new DisputeService(Client).GetAsync(disputeId, null, On(account), ct);
		var fee = d.BalanceTransactions?.Where(b => b.Amount < 0).Sum(b => b.Fee) ?? 0;
		return new StripeDispute(d.Id, d.Status, d.Amount, fee, d.ChargeId, d.PaymentIntentId);
	});

	public Task ReverseTransferAsync(string chargeId, long cents, string idempotencyKey, CancellationToken ct = default) => CallAsync(async () =>
	{
		var charge = await new ChargeService(Client).GetAsync(chargeId, cancellationToken: ct);
		if (charge.TransferId is null)
			throw new StripeGatewayException("Il pagamento non ha un trasferimento allo stabilimento.", "no_transfer", false, false);
		await new TransferReversalService(Client).CreateAsync(charge.TransferId, new TransferReversalCreateOptions { Amount = cents },
			On(null, idempotencyKey), ct);
		return true;
	});

	public Task TransferAsync(string account, long cents, string? sourceChargeId, string idempotencyKey, CancellationToken ct = default) => CallAsync(async () =>
	{
		await new TransferService(Client).CreateAsync(new TransferCreateOptions
		{
			Amount = cents, Currency = StripeValues.CurrencyEur, Destination = account, SourceTransaction = sourceChargeId,
		}, On(null, idempotencyKey), ct);
		return true;
	});

	// ----- Webhook -----

	public StripeEventEnvelope? VerifyEvent(string body, string? signature)
	{
		if (string.IsNullOrEmpty(signature))
			return null;
		foreach (var secret in new[] { _options.WebhookSecret, _options.ConnectWebhookSecret })
		{
			if (string.IsNullOrWhiteSpace(secret))
				continue;
			try
			{
				var e = EventUtility.ConstructEvent(body, signature, secret, throwOnApiVersionMismatch: false);
				return new StripeEventEnvelope(e.Id, e.Type, e.Account, (e.Data?.Object as IHasId)?.Id, body);
			}
			catch (StripeException)
			{
				// firma non valida con questo segreto: si prova l'altro
			}
		}
		return null;
	}

	// ----- Conversioni -----

	private static StripeIntent Map(PaymentIntent p)
	{
		var charge = p.LatestCharge;
		return new StripeIntent(
			p.Id, p.Status, p.ClientSecret, p.LatestChargeId, p.AmountReceived, p.AmountCapturable,
			charge?.PaymentMethodDetails?.Card?.CaptureBefore,
			charge?.PaymentMethodDetails?.Type ?? p.PaymentMethodTypes?.FirstOrDefault(),
			p.PaymentMethodId, p.CustomerId,
			p.LastPaymentError?.DeclineCode ?? p.LastPaymentError?.Code,
			p.Metadata ?? new Dictionary<string, string>());
	}

	private static StripeSetup Map(SetupIntent s)
		=> new(s.Id, s.Status, s.ClientSecret, s.PaymentMethodId, s.CustomerId, s.Metadata ?? new Dictionary<string, string>());

	private static StripeRefund Map(Stripe.Refund r)
		=> new(r.Id, r.Status, r.Amount, r.PaymentIntentId, r.FailureReason, r.Metadata ?? new Dictionary<string, string>());

	private static StripeCard? Card(PaymentMethod m)
		=> m.Card is null ? null : new StripeCard(m.Id, m.Card.Brand, m.Card.Last4, (int)m.Card.ExpMonth, (int)m.Card.ExpYear);

	private static async Task<T> CallAsync<T>(Func<Task<T>> call)
	{
		try
		{
			return await call();
		}
		catch (StripeException ex)
		{
			var error = ex.StripeError;
			var unavailable = ex.HttpStatusCode is System.Net.HttpStatusCode.TooManyRequests || (int)ex.HttpStatusCode >= 500 || error?.Type == "api_error";
			throw new StripeGatewayException(ex.Message, error?.DeclineCode ?? error?.Code, error?.Type == "card_error", unavailable, error?.PaymentIntent?.Id, ex);
		}
		catch (HttpRequestException ex)
		{
			throw new StripeGatewayException(ex.Message, null, false, true, inner: ex);
		}
	}
}
