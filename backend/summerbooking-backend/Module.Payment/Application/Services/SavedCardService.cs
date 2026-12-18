using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Shared.Contracts.Errors;
using Shared.Infrastructure;
using Shared.Security;

namespace Module.Payment.Application.Services;

/// <summary>
/// Carte salvate del cliente registrato: stanno sul conto di Summer Booking e valgono per tutti gli stabilimenti. Il
/// cliente le vede e le cancella dalla sua area; le salva pagando (scelta «salva la carta»).
/// </summary>
public sealed class SavedCardService
{
	private readonly IOnlinePaymentRepository _online;
	private readonly IStripeGateway _stripe;
	private readonly ICurrentUser _user;
	private readonly IDateTimeProvider _clock;

	public SavedCardService(IOnlinePaymentRepository online, IStripeGateway stripe, ICurrentUser user, IDateTimeProvider clock)
	{
		_online = online;
		_stripe = stripe;
		_user = user;
		_clock = clock;
	}

	private Guid AccountId => _user.Role == RoleCodes.Consumer && _user.UserId is { } id ? id : throw DomainException.Forbidden("auth.forbidden");

	public async Task<IReadOnlyList<SavedCardDto>> ListMineAsync(CancellationToken ct = default)
	{
		if (!_stripe.IsConfigured || await _online.FindProfileAsync(AccountId, ct) is not { } profile)
			return [];
		try
		{
			return (await _stripe.ListCardsAsync(profile.StripeCustomerId, ct)).Select(c => new SavedCardDto(c.Id, c.Brand, c.Last4, c.ExpMonth, c.ExpYear)).ToList();
		}
		catch (StripeGatewayException ex)
		{
			throw OnlineSupport.ToDomain(ex);
		}
	}

	public async Task DeleteMineAsync(string cardId, CancellationToken ct = default)
	{
		var profile = await _online.FindProfileAsync(AccountId, ct) ?? throw DomainException.NotFound(PaymentErrors.SavedCardNotFound);
		try
		{
			if (!(await _stripe.ListCardsAsync(profile.StripeCustomerId, ct)).Any(c => c.Id == cardId))
				throw DomainException.NotFound(PaymentErrors.SavedCardNotFound);
			await _stripe.DetachCardAsync(cardId, ct);
		}
		catch (StripeGatewayException ex)
		{
			throw OnlineSupport.ToDomain(ex);
		}
	}

	/// <summary>Cliente Stripe dell'account, creato la prima volta.</summary>
	public async Task<string> EnsureCustomerAsync(Guid accountId, string? email, string? name, CancellationToken ct)
	{
		if (await _online.FindProfileAsync(accountId, ct) is { } profile)
		{
			profile.Used(_clock.UtcNow);
			await _online.SaveChangesAsync(ct);
			return profile.StripeCustomerId;
		}
		var customerId = await _stripe.CreateCustomerAsync(email, name, new Dictionary<string, string> { ["account_id"] = accountId.ToString() },
			$"customer:{accountId:N}", ct);
		_online.Add(CustomerGatewayProfile.ForAccount(accountId, customerId, _clock.UtcNow));
		if (!await _online.TrySaveChangesAsync(ct))
			return (await _online.FindProfileAsync(accountId, ct))?.StripeCustomerId ?? customerId;
		return customerId;
	}

	/// <summary>
	/// Carte salvate e non usate da 24 mesi: si cancella il cliente su Stripe (con le carte) e poi il profilo. Senza questo
	/// passo la cancellazione della riga per la conservazione dei dati lascerebbe le carte su Stripe.
	/// </summary>
	public async Task<int> PurgeUnusedAsync(DateTime now, CancellationToken ct = default)
	{
		if (!_stripe.IsConfigured)
			return 0;
		var unused = await _online.ListUnusedProfilesAsync(now.AddMonths(-UnusedMonths), 50, ct);
		foreach (var profile in unused)
		{
			await _stripe.DeleteCustomerAsync(profile.StripeCustomerId, ct);
			_online.Remove(profile);
			await _online.SaveChangesAsync(ct);
		}
		return unused.Count;
	}

	/// <summary>Mesi senza uso dopo i quali le carte salvate si cancellano.</summary>
	public const int UnusedMonths = 24;

	/// <summary>La carta è del cliente (si controlla prima di usarla per un pagamento).</summary>
	public async Task<bool> OwnsAsync(string customerId, string cardId, CancellationToken ct)
		=> (await _stripe.ListCardsAsync(customerId, ct)).Any(c => c.Id == cardId);
}
