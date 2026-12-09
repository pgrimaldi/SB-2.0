using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="DiscountPeriodTimeRange"/> su catalog.pricing_discount_period_time_ranges.</summary>
public sealed class DiscountPeriodTimeRangeConfiguration : IEntityTypeConfiguration<DiscountPeriodTimeRange>
{
	public void Configure(EntityTypeBuilder<DiscountPeriodTimeRange> builder)
	{
		builder.ToTable("pricing_discount_period_time_ranges", "catalog", t =>
		{
			t.HasComment("Fasce orarie di un periodo di validità di uno sconto.");
			t.HasCheckConstraint("ck_catalog_pricing_discount_period_time_ranges_range", "time_to > time_from");
		});

		builder.HasKey(x => x.Id).HasName("pk_catalog_pricing_discount_period_time_ranges");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.DateRangeId)
			.HasColumnName("date_range_id")
			.IsRequired()
			.HasComment("Periodo di validità (pricing_discount_date_ranges).");

		builder.Property(x => x.From)
			.HasColumnName("time_from")
			.IsRequired()
			.HasColumnType("time")
			.HasComment("Inizio della fascia.");

		builder.Property(x => x.To)
			.HasColumnName("time_to")
			.IsRequired()
			.HasColumnType("time")
			.HasComment("Fine della fascia.");

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired().HasDefaultValueSql("now()").HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").IsRequired().HasDefaultValueSql("now()").HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasComment("Soft-delete.");

		builder.HasIndex(x => x.DateRangeId, "ix_catalog_pricing_discount_period_time_ranges_date_range")
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_catalog_pricing_discount_period_time_ranges_date_range");

		builder.HasOne<DiscountDateRange>()
			.WithMany(p => p.TimeRanges)
			.HasForeignKey(x => x.DateRangeId)
			.HasConstraintName("fk_catalog_pricing_discount_period_time_ranges_date_range")
			.OnDelete(DeleteBehavior.Cascade);
	}
}
