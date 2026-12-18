using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Conto prepagato del cliente presso uno stabilimento: tessera fisica ricaricabile o crediti da
/// cessione posto.
/// </summary>
public sealed class WalletAccount : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public Guid PropertyId { get; private set; }
	public Guid CustomerId { get; private set; }
	public WalletKind WalletKind { get; private set; }
	public string? CardNumber { get; private set; }
	public decimal Balance { get; private set; }
	public decimal LifetimeCredited { get; private set; }
	public string Currency { get; private set; } = null!;
	public WalletStatus Status { get; private set; }
	public DateTime OpenedAt { get; private set; }
	public DateTime? LastMovementAt { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<WalletTransaction> Transactions { get; private set; } = new List<WalletTransaction>();

	private WalletAccount() { }

	/// <summary>Nuova tessera prepagata del cliente nello stabilimento, con credito zero.</summary>
	public static WalletAccount OpenPrepaidCard(Guid propertyId, Guid customerId, string cardNumber, DateTime now) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = propertyId,
		CustomerId = customerId,
		WalletKind = WalletKind.PrepaidCard,
		CardNumber = cardNumber,
		Currency = "EUR",
		Status = WalletStatus.Active,
		OpenedAt = now,
	};

	/// <summary>
	/// Aggiunge credito e restituisce il movimento. Va chiamato con la riga della tessera bloccata, così il saldo scritto
	/// sul movimento è quello vero.
	/// </summary>
	public WalletTransaction Credit(decimal amount, WalletMovementSource source, Guid? operatedBy, DateTime occurredAt)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		Balance += amount;
		LifetimeCredited += amount;
		LastMovementAt = occurredAt;
		return WalletTransaction.Create(this, WalletMovementType.Credit, source, amount, operatedBy, occurredAt);
	}

	/// <summary>
	/// Toglie credito e restituisce il movimento. Senza <paramref name="allowNegative"/> il saldo non scende sotto zero
	/// (lo controlla il chiamante, che conosce l'errore da dare); con la tessera bloccata come per <see cref="Credit"/>.
	/// </summary>
	public WalletTransaction Debit(decimal amount, WalletMovementSource source, Guid? operatedBy, DateTime occurredAt, bool allowNegative = false)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		if (!allowNegative && amount > Balance)
			throw new InvalidOperationException("Credito insufficiente.");
		Balance -= amount;
		LastMovementAt = occurredAt;
		return WalletTransaction.Create(this, WalletMovementType.Debit, source, amount, operatedBy, occurredAt);
	}

	/// <summary>Tessera eliminata dal gestore: il credito residuo si perde.</summary>
	public void Close() => Status = WalletStatus.Closed;

	public bool IsActive => Status == WalletStatus.Active && DeletedAt is null;
}
