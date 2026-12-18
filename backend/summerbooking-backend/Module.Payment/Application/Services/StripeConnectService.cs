using System.Security.Cryptography;
using Microsoft.Extensions.Logging;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Shared.Contracts.Audit;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Infrastructure;
using Shared.Security;

namespace Module.Payment.Application.Services;

/// <summary>
/// Collegamento del conto Stripe dello stabilimento (OAuth, conti Standard), solo da titolare e amministratore e mai da una
/// sessione impersonata. Lo stesso conto può incassare per più stabilimenti dello stesso titolare. Scollegando si annullano i
/// link aperti e si spengono i pagamenti online; non si scollega con importi bloccati o rimborsi in corso. L'accesso al
/// conto si toglie su Stripe solo quando nessun altro stabilimento lo usa.
/// </summary>
public sealed class StripeConnectService
{
	private readonly IOnlinePaymentRepository _online;
	private readonly IStripeGateway _stripe;
	private readonly OnlineSupport _support;
	private readonly IPropertyDirectory _properties;
	private readonly ICurrentUser _user;
	private readonly PaymentScope _scope;
	private readonly PaymentAudit _audit;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<StripeConnectService> _logger;

	public StripeConnectService(
		IOnlinePaymentRepository online, OnlineSupport support, IPropertyDirectory properties, ICurrentUser user, PaymentScope scope, PaymentAudit audit,
		IDateTimeProvider clock, ILogger<StripeConnectService> logger)
	{
		_online = online;
		_stripe = support.Stripe;
		_support = support;
		_properties = properties;
		_user = user;
		_scope = scope;
		_audit = audit;
		_clock = clock;
		_logger = logger;
	}

	private Guid UserId => _user.UserId ?? throw DomainException.Unauthorized("auth.unauthenticated");

	private void EnsureNotImpersonating()
	{
		if (_user.ImpersonatorUserId is not null)
			throw DomainException.Forbidden(PaymentErrors.NotAllowedWhileImpersonating);
	}

	public async Task<StripeConnectStateDto> CreateStateAsync(CancellationToken ct = default)
	{
		EnsureNotImpersonating();
		var state = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
		var row = StripeConnectState.Create(state, UserId, _scope.PropertyId, _clock.UtcNow);
		_online.Add(row);
		await _online.SaveChangesAsync(ct);
		return new StripeConnectStateDto(state, row.ExpiresAt);
	}

	/// <summary>Ritorno da Stripe: scambia il codice e collega il conto. Restituisce l'id del conto, come <c>get-stripe-information</c>.</summary>
	public async Task<string> ConnectAsync(ConnectStripeRequest request, CancellationToken ct = default)
	{
		EnsureNotImpersonating();
		var propertyId = _scope.PropertyId;
		if (!await _online.TryConsumeStateAsync(request.State, UserId, propertyId, _clock.UtcNow, ct))
			throw DomainException.Unprocessable(PaymentErrors.StripeStateInvalid);
		if (!_stripe.IsConfigured)
			throw new DomainException(PaymentErrors.StripeUnavailable, 503);

		string accountId;
		StripeAccountInfo info;
		try
		{
			accountId = await _stripe.ConnectAsync(request.Code, ct);
			info = await _stripe.GetAccountAsync(accountId, ct);
		}
		catch (StripeGatewayException ex) when (ex.IsUnavailable)
		{
			throw new DomainException(PaymentErrors.StripeUnavailable, 503);
		}
		catch (StripeGatewayException ex) when (ex.Code is "invalid_grant" or "invalid_request")
		{
			throw DomainException.Unprocessable(PaymentErrors.StripeCodeInvalid);
		}

		// lo stesso conto solo fra stabilimenti dello stesso titolare
		var others = (await _online.ListAccountUsersAsync(accountId, ct)).Where(a => a.PropertyId != propertyId).ToList();
		var cards = await _properties.FindManyAsync([propertyId, .. others.Select(o => o.PropertyId)], ct);
		var owner = cards.GetValueOrDefault(propertyId)?.OwnerUserId;
		if (others.Any(o => owner is null || cards.GetValueOrDefault(o.PropertyId)?.OwnerUserId != owner))
			throw DomainException.Conflict(PaymentErrors.StripeAccountTaken);

		var now = _clock.UtcNow;
		var row = await _online.FindAccountRowAsync(propertyId, ct);
		var previous = row is { IsActive: true } ? row.StripeAccountId : null;
		if (row is null)
		{
			row = ConnectedAccount.Connect(propertyId, accountId, owner, UserId, now);
			_online.Add(row);
		}
		else
			row.Reconnect(accountId, owner, UserId, now);
		row.Refresh(info.ChargesEnabled, info.PayoutsEnabled, info.DetailsSubmitted, info.Disabled);
		if (!await _online.TrySaveChangesAsync(ct))
			throw DomainException.Conflict(PaymentErrors.StripeAccountTaken);

		await _audit.RecordAsync(AuditActionCodes.Payment.StripeAccountConnected, propertyId, AuditActionCodes.Payment.Targets.StripeAccount, null,
			new Dictionary<string, object?> { ["previousAccountId"] = previous, ["accountId"] = accountId, ["chargesEnabled"] = info.ChargesEnabled }, ct: ct);
		return accountId;
	}

	/// <summary>Scollega il conto dallo stabilimento.</summary>
	public async Task DisconnectAsync(CancellationToken ct = default)
	{
		EnsureNotImpersonating();
		var propertyId = _scope.PropertyId;
		var account = await _online.FindActiveAccountAsync(propertyId, ct) ?? throw DomainException.NotFound(PaymentErrors.StripeNotConnected);
		if (await _online.HasOpenMoneyAsync(propertyId, ct))
			throw DomainException.Conflict(PaymentErrors.StripeDisconnectBlocked);

		var now = _clock.UtcNow;
		var canceled = 0;
		foreach (var link in await _online.ListPendingLinksOfPropertyAsync(propertyId, ct))
			if (link.ReservationPublicId is { } reservationId)
				canceled += await _support.CancelLinksAsync(propertyId, reservationId, now, ct);
		account.Revoke(now);
		await _online.SaveChangesAsync(ct);

		var deauthorized = false;
		if ((await _online.ListAccountUsersAsync(account.StripeAccountId, ct)).Count == 0 && _stripe.IsConfigured)
		{
			try
			{
				await _stripe.DeauthorizeAsync(account.StripeAccountId, ct);
				deauthorized = true;
			}
			catch (StripeGatewayException ex)
			{
				// già tolto dal titolare su Stripe, o Stripe non risponde: il conto per noi è comunque scollegato
				_logger.LogWarning("Scollegamento su Stripe del conto {Account} non riuscito: {Code}", account.StripeAccountId, ex.Code);
			}
		}
		await _audit.RecordAsync(AuditActionCodes.Payment.StripeAccountDisconnected, propertyId, AuditActionCodes.Payment.Targets.StripeAccount, null,
			new Dictionary<string, object?> { ["accountId"] = account.StripeAccountId, ["linksCanceled"] = canceled, ["deauthorized"] = deauthorized }, ct: ct);
	}

	// ----- Eventi del conto (webhook) -----

	/// <summary>Stato del conto cambiato su Stripe: vale per tutti gli stabilimenti che lo usano.</summary>
	public async Task<Guid?> RefreshAsync(string accountId, CancellationToken ct)
	{
		var users = await _online.ListAccountUsersAsync(accountId, ct);
		if (users.Count == 0)
			return null;
		var info = await _stripe.GetAccountAsync(accountId, ct);
		foreach (var account in users)
			account.Refresh(info.ChargesEnabled, info.PayoutsEnabled, info.DetailsSubmitted, info.Disabled);
		await _online.SaveChangesAsync(ct);
		return users[0].PropertyId;
	}

	/// <summary>Il titolare ha tolto a Summer Booking l'accesso al conto da Stripe: si scollega da tutti gli stabilimenti.</summary>
	public async Task<Guid?> DeauthorizedAsync(string accountId, CancellationToken ct)
	{
		var users = await _online.ListAccountUsersAsync(accountId, ct);
		var now = _clock.UtcNow;
		foreach (var account in users)
		{
			account.Revoke(now);
			foreach (var link in await _online.ListPendingLinksOfPropertyAsync(account.PropertyId, ct))
				link.Cancel(now);
		}
		await _online.SaveChangesAsync(ct);
		foreach (var account in users)
			await _audit.RecordAsync(AuditActionCodes.Payment.StripeAccountDisconnected, account.PropertyId, AuditActionCodes.Payment.Targets.StripeAccount,
				null, new Dictionary<string, object?> { ["accountId"] = accountId, ["fromStripe"] = true }, ct: ct);
		return users.FirstOrDefault()?.PropertyId;
	}
}
