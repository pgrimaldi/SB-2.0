using Module.Payment.Application.Abstractions;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Identity;
using Shared.Contracts.Payment;
using Shared.Infrastructure;

namespace Module.Payment.Application.Services;

/// <summary>
/// Tessera prepagata usata per pagare una prenotazione dal sito: si riconosce da numero ed email del titolare (senza email
/// non si usa online). Il credito si scala subito, mai sotto zero, e l'incasso vale per la prenotazione con il metodo
/// «tessera». Un errore non dice se è sbagliato il numero o l'email.
/// </summary>
public sealed class OnlinePrepaidCards : IOnlinePrepaidCards
{
	private readonly IWalletRepository _wallets;
	private readonly ILedgerRepository _ledger;
	private readonly ICustomerDirectory _customers;
	private readonly ReservationPayments _payments;
	private readonly PaymentAudit _audit;
	private readonly IDateTimeProvider _clock;

	public OnlinePrepaidCards(
		IWalletRepository wallets, ILedgerRepository ledger, ICustomerDirectory customers, ReservationPayments payments, PaymentAudit audit, IDateTimeProvider clock)
	{
		_wallets = wallets;
		_ledger = ledger;
		_customers = customers;
		_payments = payments;
		_audit = audit;
		_clock = clock;
	}

	public async Task PayAsync(OnlinePrepaidPayment payment, CancellationToken ct = default)
	{
		if (payment.Amount <= 0 || decimal.Round(payment.Amount, 2) != payment.Amount)
			throw DomainException.Unprocessable(PaymentErrors.InvalidAmount);
		var now = _clock.UtcNow;
		WalletAccount? wallet;
		WalletTransaction movement;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			wallet = await _wallets.FindByNumberForUpdateAsync(payment.PropertyId, payment.CardNumber.Trim(), ct);
			var holder = wallet is null ? null : (await _customers.ListAsync(payment.PropertyId, [wallet.CustomerId], ct)).FirstOrDefault();
			if (wallet is null || holder?.Email is not { Length: > 0 } email || !string.Equals(email.Trim(), payment.Email.Trim(), StringComparison.OrdinalIgnoreCase))
				throw DomainException.Unprocessable(PaymentErrors.PrepaidCardInvalid);
			if (payment.Amount > wallet.Balance)
				throw DomainException.Unprocessable(PaymentErrors.PrepaidCardInsufficientCredit, new Dictionary<string, object?> { ["balance"] = wallet.Balance });

			movement = wallet.Debit(payment.Amount, WalletMovementSource.ReservationSettlement, null, now);
			var labels = payment.Labels is { } l ? new EntryLabels(l.BookingNumber, l.SpotLabel, l.CustomerName) : EntryLabels.None;
			var entry = LedgerEntry.OnlineIncome(payment.PropertyId, payment.ReservationId, payment.Amount, PaymentMode.PrepaidCard, LedgerSource.Wallet, false,
				null, $"wallet:{movement.PublicId:N}", wallet.CustomerId, now, payment.StayFrom, payment.StayTo, labels);
			movement.WithLedgerEntry(entry.PublicId);
			_wallets.AddMovement(movement);
			_ledger.Add(entry);
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Payment.PrepaidCardCharged, payment.PropertyId, AuditActionCodes.Payment.Targets.PrepaidCard,
			wallet.PublicId, new Dictionary<string, object?>
			{
				["amount"] = payment.Amount, ["balance"] = wallet.Balance, ["movementId"] = movement.PublicId, ["reservationId"] = payment.ReservationId,
				["online"] = true,
			}, payment.Labels?.BookingNumber, payment.Labels?.SpotLabel, ct: ct);
		await _payments.PublishTotalsAsync(payment.PropertyId, payment.ReservationId, ct);
	}
}
