using Microsoft.Extensions.Logging;
using Module.Payment.Application.Abstractions;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Contracts.Events;
using Shared.Infrastructure;
using System.Security.Cryptography;

namespace Module.Payment.Application.Services;

/// <summary>
/// Sharing: il titolare matura la ricarica della tessera prepagata impostata dallo stabilimento. Se il cliente non ha
/// ancora la tessera, si crea. Ogni giorno ripreso accredita una volta sola (chiave sull'offerta); il voucher lo emette
/// Catalog.
/// </summary>
public sealed class ResaleCreditEarnedHandler : IIntegrationEventHandler<ResaleCreditEarned>
{
	private readonly IWalletRepository _wallets;
	private readonly IDateTimeProvider _clock;
	private readonly PaymentAudit _audit;

	public ResaleCreditEarnedHandler(IWalletRepository wallets, IDateTimeProvider clock, PaymentAudit audit)
	{
		_wallets = wallets;
		_clock = clock;
		_audit = audit;
	}

	public async Task HandleAsync(ResaleCreditEarned @event, CancellationToken ct = default)
	{
		if (@event.CardTopUpAmount is not { } amount || amount <= 0)
			return;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			var wallet = await PrepaidCards.LockOrOpenAsync(_wallets, @event.PropertyId, @event.CustomerId, _clock.UtcNow, ct);
			if (wallet.Id != 0 && await _wallets.FindResaleMovementAsync(wallet.Id, @event.OfferId, WalletMovementType.Credit, ct) is not null)
				return;
			var movement = wallet.Credit(amount, WalletMovementSource.ResaleCreditEarned, null, @event.OccurredAt).ForResaleOffer(@event.OfferId);
			_wallets.AddMovement(movement);
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
			await _audit.RecordAsync(AuditActionCodes.Payment.PrepaidCardToppedUp, wallet.PropertyId, AuditActionCodes.Payment.Targets.PrepaidCard,
				wallet.PublicId, new Dictionary<string, object?>
				{
					["amount"] = amount, ["balance"] = wallet.Balance, ["resaleOfferId"] = @event.OfferId, ["offerDate"] = @event.OfferDate,
					["holderReservationId"] = @event.HolderReservationId, ["cardNumber"] = wallet.CardNumber,
				}, ct: ct);
		}
	}
}

/// <summary>
/// Giorno dello sharing tolto: la ricarica di quel giorno si annulla, anche se il credito è già stato speso (la tessera va
/// in negativo: è l'unico caso).
/// </summary>
public sealed class ResaleCreditReversedHandler : IIntegrationEventHandler<ResaleCreditReversed>
{
	private readonly IWalletRepository _wallets;
	private readonly IDateTimeProvider _clock;
	private readonly PaymentAudit _audit;
	private readonly ILogger<ResaleCreditReversedHandler> _logger;

	public ResaleCreditReversedHandler(IWalletRepository wallets, IDateTimeProvider clock, PaymentAudit audit, ILogger<ResaleCreditReversedHandler> logger)
	{
		_wallets = wallets;
		_clock = clock;
		_audit = audit;
		_logger = logger;
	}

	public async Task HandleAsync(ResaleCreditReversed @event, CancellationToken ct = default)
	{
		if (@event.CardTopUpAmount is not { } amount || amount <= 0)
			return;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			var wallet = await _wallets.FindByCustomerForUpdateAsync(@event.PropertyId, @event.CustomerId, ct);
			if (wallet is null)
			{
				_logger.LogWarning("Annullo della ricarica dello sharing senza tessera: stabilimento {PropertyId}, offerta {OfferId}", @event.PropertyId, @event.OfferId);
				return;
			}
			var credit = await _wallets.FindResaleMovementAsync(wallet.Id, @event.OfferId, WalletMovementType.Credit, ct);
			if (credit is null || await _wallets.FindResaleMovementAsync(wallet.Id, @event.OfferId, WalletMovementType.Debit, ct) is not null)
				return;
			var movement = wallet.Debit(credit.Amount, WalletMovementSource.Reversal, null, @event.OccurredAt, allowNegative: true)
				.ForResaleOffer(@event.OfferId).Reversing(credit);
			_wallets.AddMovement(movement);
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
			await _audit.RecordAsync(AuditActionCodes.Payment.PrepaidCardChargeReversed, wallet.PropertyId, AuditActionCodes.Payment.Targets.PrepaidCard,
				wallet.PublicId, new Dictionary<string, object?>
				{
					["amount"] = -credit.Amount, ["balance"] = wallet.Balance, ["resaleOfferId"] = @event.OfferId, ["offerDate"] = @event.OfferDate,
					["cardNumber"] = wallet.CardNumber,
				}, ct: ct);
		}
	}
}

/// <summary>Numeri e apertura delle tessere, usati dal gestionale e dallo sharing.</summary>
internal static class PrepaidCards
{
	private const int NumberBytes = 8;

	/// <summary>Numero della tessera: 16 caratteri esadecimali maiuscoli casuali, come quelle già in uso, unico nello stabilimento.</summary>
	public static async Task<string> NewNumberAsync(IWalletRepository wallets, Guid propertyId, CancellationToken ct)
	{
		while (true)
		{
			var number = Convert.ToHexString(RandomNumberGenerator.GetBytes(NumberBytes));
			if (!await wallets.CardNumberExistsAsync(propertyId, number, ct))
				return number;
		}
	}

	/// <summary>La tessera del cliente bloccata; se non c'è, una nuova (da salvare con il primo movimento).</summary>
	public static async Task<WalletAccount> LockOrOpenAsync(IWalletRepository wallets, Guid propertyId, Guid customerId, DateTime now, CancellationToken ct)
	{
		if (await wallets.FindByCustomerForUpdateAsync(propertyId, customerId, ct) is { } existing)
			return existing;
		var wallet = WalletAccount.OpenPrepaidCard(propertyId, customerId, await NewNumberAsync(wallets, propertyId, ct), now);
		wallets.Add(wallet);
		return wallet;
	}
}
