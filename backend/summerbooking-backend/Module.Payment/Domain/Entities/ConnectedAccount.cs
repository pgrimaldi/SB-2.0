using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Conto Stripe (Standard, collegato con OAuth) che incassa per uno stabilimento. Lo stesso conto può servire più
/// stabilimenti dello stesso titolare: una riga per stabilimento.
/// </summary>
public sealed class ConnectedAccount : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PropertyId { get; private set; }
	public string StripeAccountId { get; private set; } = null!;
	public ConnectOnboardingState OnboardingState { get; private set; }
	public bool ChargesEnabled { get; private set; }
	public bool PayoutsEnabled { get; private set; }
	public DateTime ConnectedAt { get; private set; }
	public DateTime? RevokedAt { get; private set; }

	/// <summary>Titolare dello stabilimento al collegamento: il conto si condivide solo fra stabilimenti dello stesso titolare.</summary>
	public Guid? OwnerUserId { get; private set; }

	public Guid? ConnectedByUserId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private ConnectedAccount() { }

	public bool IsActive => RevokedAt is null && DeletedAt is null;

	public static ConnectedAccount Connect(Guid propertyId, string stripeAccountId, Guid? ownerUserId, Guid? userId, DateTime now) => new()
	{
		PropertyId = propertyId,
		StripeAccountId = stripeAccountId,
		OnboardingState = ConnectOnboardingState.Pending,
		OwnerUserId = ownerUserId,
		ConnectedByUserId = userId,
		ConnectedAt = now,
	};

	/// <summary>Nuovo collegamento sulla riga dello stabilimento (dopo uno scollegamento o con un altro conto).</summary>
	public void Reconnect(string stripeAccountId, Guid? ownerUserId, Guid? userId, DateTime now)
	{
		StripeAccountId = stripeAccountId;
		OwnerUserId = ownerUserId;
		ConnectedByUserId = userId;
		ConnectedAt = now;
		RevokedAt = null;
		OnboardingState = ConnectOnboardingState.Pending;
	}

	/// <summary>Stato del conto letto da Stripe.</summary>
	public void Refresh(bool chargesEnabled, bool payoutsEnabled, bool detailsSubmitted, bool disabled)
	{
		ChargesEnabled = chargesEnabled;
		PayoutsEnabled = payoutsEnabled;
		OnboardingState = disabled ? ConnectOnboardingState.Disabled
			: chargesEnabled && payoutsEnabled ? ConnectOnboardingState.Active
			: detailsSubmitted ? ConnectOnboardingState.Restricted
			: ConnectOnboardingState.Pending;
	}

	/// <summary>Scollegato dal gestore o dal titolare del conto su Stripe.</summary>
	public void Revoke(DateTime now) => RevokedAt ??= now;
}
