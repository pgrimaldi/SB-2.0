using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Movimento del borsellino (ricarica o consumo); append-only, il saldo del conto è la somma di queste
/// righe. Entità figlia di <see cref="WalletAccount"/> con identità pubblica propria (non owned).
/// </summary>
public sealed class WalletTransaction : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long WalletId { get; private set; }
	public WalletAccount? Wallet { get; private set; }
	public Guid PropertyId { get; private set; }
	public Guid CustomerId { get; private set; }
	public WalletMovementType MovementType { get; private set; }
	public WalletMovementSource Source { get; private set; }
	public decimal Amount { get; private set; }
	public string Currency { get; private set; } = null!;
	public decimal BalanceAfter { get; private set; }
	public Guid? ReservationPublicId { get; private set; }
	public Guid? ResaleOfferRef { get; private set; }
	public long? ReversesTransactionId { get; private set; }
	public WalletTransaction? ReversesTransaction { get; private set; }
	public Guid? LedgerEntryRef { get; private set; }
	public Guid? OperatedByUserId { get; private set; }
	public DateTime OccurredAt { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<WalletTransactionItem> Items { get; private set; } = new List<WalletTransactionItem>();

	private WalletTransaction() { }

	internal static WalletTransaction Create(
		WalletAccount wallet, WalletMovementType type, WalletMovementSource source, decimal amount, Guid? operatedBy, DateTime occurredAt) => new()
	{
		PublicId = Guid.CreateVersion7(),
		Wallet = wallet,
		PropertyId = wallet.PropertyId,
		CustomerId = wallet.CustomerId,
		MovementType = type,
		Source = source,
		Amount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
		Currency = wallet.Currency,
		BalanceAfter = wallet.Balance,
		OperatedByUserId = operatedBy,
		OccurredAt = occurredAt,
	};

	/// <summary>Riferimento all'offerta dello sharing che ha prodotto il movimento.</summary>
	public WalletTransaction ForResaleOffer(Guid offerId)
	{
		ResaleOfferRef = offerId;
		return this;
	}

	/// <summary>Riferimento all'incasso di cassa della ricarica.</summary>
	public WalletTransaction WithLedgerEntry(Guid entryId)
	{
		LedgerEntryRef = entryId;
		return this;
	}

	/// <summary>Questo movimento annulla quello indicato.</summary>
	public WalletTransaction Reversing(WalletTransaction original)
	{
		ReversesTransaction = original;
		return this;
	}

	/// <summary>Voce dell'addebito: cosa ha comprato il cliente.</summary>
	public WalletTransaction WithItem(string description, int quantity, decimal unitPrice, Guid? saleItemId)
	{
		Items.Add(WalletTransactionItem.Create(PropertyId, description, quantity, unitPrice, saleItemId));
		return this;
	}
}
