using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Impostazioni dei pagamenti dello stabilimento: metodi online spenti dal gestore e aliquota IVA dei consumi che le casse
/// esterne mandano senza aliquota. Senza riga valgono i predefiniti.
/// </summary>
public sealed class PaymentSettings : IAuditable
{
	public const decimal DefaultConsumptionVatRate = 10m;

	public long Id { get; private set; }
	public Guid PropertyId { get; private set; }

	/// <summary>Metodi online che lo stabilimento non vuole offrire, fra quelli decisi da Summer Booking.</summary>
	public List<OnlineMethod> DisabledOnlineMethods { get; private set; } = new();

	public decimal ConsumptionVatRate { get; private set; } = DefaultConsumptionVatRate;

	/// <summary>Versione della riga (<c>xmin</c>) per il controllo delle modifiche contemporanee.</summary>
	public uint Version { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }

	private PaymentSettings() { }

	public static PaymentSettings CreateDefault(Guid propertyId) => new() { PropertyId = propertyId };

	public void Update(IReadOnlyCollection<OnlineMethod> disabledOnlineMethods, decimal consumptionVatRate)
	{
		DisabledOnlineMethods = disabledOnlineMethods.Distinct().Order().ToList();
		ConsumptionVatRate = consumptionVatRate;
	}
}
