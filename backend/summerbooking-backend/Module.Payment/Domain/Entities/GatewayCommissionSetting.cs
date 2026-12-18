using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Commissione di Summer Booking sui pagamenti online di uno stabilimento, per canale: percentuale più fisso, oppure
/// esente. La decide il systemadmin; senza riga valgono i predefiniti.
/// </summary>
public sealed class GatewayCommissionSetting : IAuditable, ISoftDeletable
{
	public const decimal DefaultRate = 6.00m;
	public const decimal DefaultFixedFee = 0.50m;

	public long Id { get; private set; }
	public Guid PropertyId { get; private set; }
	public ChannelCommission BeachSite { get; private set; } = ChannelCommission.Default;
	public ChannelCommission BeachIframe { get; private set; } = ChannelCommission.Default;
	public ChannelCommission ServicesSite { get; private set; } = ChannelCommission.Default;
	public ChannelCommission ServicesIframe { get; private set; } = ChannelCommission.Default;
	public ChannelCommission PaymentLink { get; private set; } = ChannelCommission.Default;

	/// <summary>Versione della riga (<c>xmin</c>) per il controllo delle modifiche contemporanee.</summary>
	public uint Version { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private GatewayCommissionSetting() { }

	public static GatewayCommissionSetting CreateDefault(Guid propertyId) => new() { PropertyId = propertyId };

	public ChannelCommission For(CommissionChannel channel) => channel switch
	{
		CommissionChannel.BeachSite => BeachSite,
		CommissionChannel.BeachIframe => BeachIframe,
		CommissionChannel.ServicesSite => ServicesSite,
		CommissionChannel.ServicesIframe => ServicesIframe,
		CommissionChannel.PaymentLink => PaymentLink,
		_ => throw new ArgumentOutOfRangeException(nameof(channel)),
	};

	public void Update(IReadOnlyDictionary<CommissionChannel, ChannelCommission> channels)
	{
		BeachSite = channels[CommissionChannel.BeachSite];
		BeachIframe = channels[CommissionChannel.BeachIframe];
		ServicesSite = channels[CommissionChannel.ServicesSite];
		ServicesIframe = channels[CommissionChannel.ServicesIframe];
		PaymentLink = channels[CommissionChannel.PaymentLink];
	}
}

/// <summary>Commissione di un canale: percentuale sull'importo più un fisso in euro; esente = nessuna commissione.</summary>
public sealed record ChannelCommission(decimal Rate, decimal FixedFee, bool Exempt)
{
	public static readonly ChannelCommission Default = new(GatewayCommissionSetting.DefaultRate, GatewayCommissionSetting.DefaultFixedFee, false);

	/// <summary>Commissione su un importo, in euro arrotondati al centesimo; zero se esente.</summary>
	public decimal On(decimal amount)
		=> Exempt || amount <= 0 ? 0m : decimal.Round(amount * Rate / 100m + FixedFee, 2, MidpointRounding.AwayFromZero);
}
