using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="PaymentSettings"/> su payment.payment_settings.</summary>
public sealed class PaymentSettingsConfiguration : IEntityTypeConfiguration<PaymentSettings>
{
	public void Configure(EntityTypeBuilder<PaymentSettings> builder)
	{
		builder.ToTable("payment_settings", "payment", t =>
		{
			t.HasComment("Impostazioni dei pagamenti dello stabilimento: metodi online spenti e aliquota IVA dei consumi delle casse esterne.");
			t.HasCheckConstraint("ck_payment_payment_settings_vat", "consumption_vat_rate >= 0 AND consumption_vat_rate <= 100");
		});

		builder.HasKey(x => x.Id).HasName("pk_payment_payment_settings");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();
		builder.Property(x => x.PropertyId).HasColumnName("property_id").IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema.");
		builder.Property(x => x.DisabledOnlineMethods)
			.HasColumnName("disabled_online_methods")
			.HasColumnType("payment.online_method[]")
			.HasDefaultValueSql("'{}'")
			.IsRequired()
			.HasComment("Metodi online che lo stabilimento non offre, fra quelli decisi da Summer Booking.");
		builder.Property(x => x.ConsumptionVatRate)
			.HasColumnName("consumption_vat_rate")
			.HasColumnType("numeric(5,2)")
			.HasDefaultValue(PaymentSettings.DefaultConsumptionVatRate)
			.IsRequired()
			.HasComment("Aliquota IVA % dei consumi mandati dalle casse esterne senza aliquota.");
		builder.Property(x => x.Version).IsRowVersion();
		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Ultima modifica della riga.");

		builder.HasIndex(x => x.PropertyId).IsUnique().HasDatabaseName("uq_payment_payment_settings_property");
	}
}
