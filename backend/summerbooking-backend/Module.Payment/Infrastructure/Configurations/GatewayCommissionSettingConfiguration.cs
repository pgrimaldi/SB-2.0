using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="GatewayCommissionSetting"/> su payment.gateway_commission_settings.</summary>
public sealed class GatewayCommissionSettingConfiguration : IEntityTypeConfiguration<GatewayCommissionSetting>
{
	public void Configure(EntityTypeBuilder<GatewayCommissionSetting> builder)
	{
		builder.ToTable("gateway_commission_settings", "payment", t => t.HasComment(
			"Commissione di Summer Booking sui pagamenti online, per stabilimento e canale: percentuale più fisso, oppure esente."));

		builder.HasKey(x => x.Id).HasName("pk_payment_gateway_commission_settings");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PropertyId)
			.HasColumnName("property_id")
			.IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema; stabilimento a cui si applica la commissione.");

		Channel(builder.ComplexProperty(x => x.BeachSite), "beach_site", "prenotazioni delle postazioni dal sito Summer Booking e dall'app");
		Channel(builder.ComplexProperty(x => x.BeachIframe), "beach_iframe", "prenotazioni delle postazioni dall'iframe sul sito dello stabilimento");
		Channel(builder.ComplexProperty(x => x.ServicesSite), "services_site", "servizi prenotati dal sito Summer Booking e dall'app");
		Channel(builder.ComplexProperty(x => x.ServicesIframe), "services_iframe", "servizi prenotati dall'iframe");
		Channel(builder.ComplexProperty(x => x.PaymentLink), "payment_link", "link di pagamento e tavoli");

		builder.Property(x => x.Version).IsRowVersion();

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at")
			.HasComment("Soft-delete alla cessazione dello stabilimento.");

		builder.HasIndex(x => x.PropertyId)
			.IsUnique()
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("uq_payment_gateway_commission_settings_property");
	}

	private static void Channel(ComplexPropertyBuilder<ChannelCommission> channel, string prefix, string what)
	{
		channel.IsRequired();
		channel.Property(x => x.Rate)
			.HasColumnName($"{prefix}_rate")
			.HasColumnType("numeric(5,2)")
			.HasDefaultValue(GatewayCommissionSetting.DefaultRate)
			.IsRequired()
			.HasComment($"Percentuale trattenuta su {what}.");
		channel.Property(x => x.FixedFee)
			.HasColumnName($"{prefix}_fixed_fee")
			.HasColumnType("numeric(12,2)")
			.HasDefaultValue(GatewayCommissionSetting.DefaultFixedFee)
			.IsRequired()
			.HasComment($"Fisso in euro aggiunto alla percentuale su {what}.");
		channel.Property(x => x.Exempt)
			.HasColumnName($"{prefix}_exempt")
			.HasDefaultValue(false)
			.IsRequired()
			.HasComment($"Nessuna commissione su {what}: il cliente paga il prezzo e lo stabilimento i costi di Stripe.");
	}
}
