using Module.Notification.Domain.Enums;

namespace Module.Notification.Application.Abstractions;

/// <summary>Il consenso di un contatto marketing, con la scheda cliente e l'email (già in minuscolo) che lo identificano.</summary>
public sealed record MarketingConsentRow(Guid? CustomerPublicId, string Email, MarketingConsentStatus Status);

public interface IMarketingContactRepository
{
	/// <summary>I contatti vivi dello stabilimento con una di queste schede cliente o una di queste email (in minuscolo).</summary>
	Task<IReadOnlyList<MarketingConsentRow>> ListConsentsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> customerIds, IReadOnlyCollection<string> emails, CancellationToken ct = default);
}
