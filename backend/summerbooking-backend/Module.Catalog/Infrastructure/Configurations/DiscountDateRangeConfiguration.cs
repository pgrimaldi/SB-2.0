using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="DiscountDateRange"/> su catalog.pricing_discount_date_ranges.</summary>
public sealed class DiscountDateRangeConfiguration : IEntityTypeConfiguration<DiscountDateRange>
{
	public void Configure(EntityTypeBuilder<DiscountDateRange> builder)
	{
		builder.ToTable("pricing_discount_date_ranges", "catalog", t =>
		{
			t.HasComment("Periodo di validità di un voucher sconto, con i suoi giorni; i periodi dello stesso sconto non si sovrappongono.");
			t.HasCheckConstraint("ck_catalog_pricing_discount_date_ranges_range", "ends_on >= starts_on");
		});

		builder.HasKey(x => x.Id).HasName("pk_catalog_pricing_discount_date_ranges");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.DiscountId)
			.HasColumnName("discount_id")
			.IsRequired()
			.HasComment("Voucher a cui appartiene la finestra di validità.");
		builder.HasOne<Discount>()
			.WithMany(d => d.ValidityWindows)
			.HasForeignKey(x => x.DiscountId)
			.HasConstraintName("fk_catalog_pricing_discount_date_ranges_discount")
			.OnDelete(DeleteBehavior.Cascade);

		builder.Property(x => x.StartsOn)
			.HasColumnName("starts_on")
			.IsRequired()
			.HasComment("Inizio dell'intervallo in cui il voucher è riscattabile.");

		builder.Property(x => x.EndsOn)
			.HasColumnName("ends_on")
			.IsRequired()
			.HasComment("Fine dell'intervallo in cui il voucher è riscattabile.");

		builder.Property(x => x.Weekdays)
			.HasColumnName("weekdays")
			.HasColumnType("catalog.weekday[]")
			.HasDefaultValueSql("'{}'")
			.IsRequired()
			.HasComment("Giorni di validità nel periodo; vuoto = tutti.");

		// Default now() a schema su created_at/updated_at: nessuna convenzione EF globale lo applica
		// (ModuleDbContextConventions mette solo il converter UTC e il query filter soft-delete), e un ETL
		// che omette queste colonne dall'INSERT per lasciare scattare il default fallirebbe sul NOT NULL.
		builder.Property(x => x.CreatedAt)
			.HasColumnName("created_at")
			.IsRequired()
			.HasDefaultValueSql("now()")
			.HasComment("Creazione della riga.");

		builder.Property(x => x.UpdatedAt)
			.HasColumnName("updated_at")
			.IsRequired()
			.HasDefaultValueSql("now()")
			.HasComment("Ultima modifica della riga.");


		builder.Property(x => x.DeletedAt)
			.HasColumnName("deleted_at")
			.HasComment("Soft-delete della finestra di validità.");

		builder.HasIndex(x => new { x.DiscountId, x.StartsOn, x.EndsOn })
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_catalog_pricing_discount_date_ranges_discount_range");

		builder.HasMany(x => x.TimeRanges).WithOne().HasForeignKey(t => t.DateRangeId);
	}
}
