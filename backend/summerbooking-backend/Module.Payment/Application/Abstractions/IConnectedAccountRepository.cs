namespace Module.Payment.Application.Abstractions;

/// <summary>Conti Stripe Connect collegati agli stabilimenti.</summary>
public interface IConnectedAccountRepository
{
	/// <summary>Id del conto collegato e non revocato dello stabilimento, oppure null.</summary>
	Task<string?> FindActiveAccountIdAsync(Guid propertyId, CancellationToken ct = default);
}
