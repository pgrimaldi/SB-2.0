using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Cliente Stripe di un cliente registrato, sul conto di Summer Booking: le carte salvate valgono per tutti gli
/// stabilimenti. <see cref="CustomerPublicId"/> è l'account del cliente; <see cref="ConnectedAccountId"/> resta null.
/// </summary>
public sealed class CustomerGatewayProfile : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid CustomerPublicId { get; private set; }
	public long? ConnectedAccountId { get; private set; }
	public ConnectedAccount? ConnectedAccount { get; private set; }
	public string StripeCustomerId { get; private set; } = null!;
	public string? DefaultPaymentMethodId { get; private set; }
	public DateTime? LastUsedAt { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private CustomerGatewayProfile() { }

	public static CustomerGatewayProfile ForAccount(Guid accountId, string stripeCustomerId, DateTime now)
		=> new() { CustomerPublicId = accountId, StripeCustomerId = stripeCustomerId, LastUsedAt = now };

	public void Used(DateTime now) => LastUsedAt = now;
}
