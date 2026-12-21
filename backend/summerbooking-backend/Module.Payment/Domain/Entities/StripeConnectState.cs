namespace Module.Payment.Domain.Entities;

/// <summary>
/// Valore <c>state</c> del collegamento a Stripe: creato dal server, legato a utente e stabilimento, vale 10 minuti e una
/// volta sola. Al ritorno da Stripe il front lo rimanda insieme al codice.
/// </summary>
public sealed class StripeConnectState
{
	public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

	public long Id { get; private set; }
	public string State { get; private set; } = null!;
	public Guid UserId { get; private set; }
	public Guid PropertyId { get; private set; }
	public DateTime ExpiresAt { get; private set; }
	public DateTime? UsedAt { get; private set; }
	public DateTime CreatedAt { get; private set; }

	private StripeConnectState() { }

	public static StripeConnectState Create(string state, Guid userId, Guid propertyId, DateTime now)
		=> new() { State = state, UserId = userId, PropertyId = propertyId, ExpiresAt = now + Lifetime, CreatedAt = now };
}
