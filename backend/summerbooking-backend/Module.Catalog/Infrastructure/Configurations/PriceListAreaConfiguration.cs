using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="PriceListArea"/> su catalog.pricing_price_list_areas.</summary>
public sealed class PriceListAreaConfiguration : IEntityTypeConfiguration<PriceListArea>
{
	public void Configure(EntityTypeBuilder<PriceListArea> builder)
	{
		builder.ToTable("pricing_price_list_areas", "catalog", t => t.HasComment("Aree della mappa abilitate per un pacchetto: dato del pannello, il preventivo non lo guarda."));

		builder.HasKey(x => x.Id).HasName("pk_catalog_pricing_price_list_areas");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PriceListId)
			.HasColumnName("price_list_id")
			.IsRequired()
			.HasComment("Listino.");

		builder.Property(x => x.SpotId)
			.HasColumnName("spot_id")
			.IsRequired()
			.HasComment("Area della mappa (map_spots con is_area).");

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired().HasDefaultValueSql("now()").HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").IsRequired().HasDefaultValueSql("now()").HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasComment("Soft-delete.");

		builder.HasIndex(x => new { x.PriceListId, x.SpotId })
			.IsUnique()
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("uq_catalog_pricing_price_list_areas_spot");

		builder.HasIndex(x => x.SpotId)
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_catalog_pricing_price_list_areas_spot");

		builder.HasOne<PriceList>()
			.WithMany(p => p.Areas)
			.HasForeignKey(x => x.PriceListId)
			.HasConstraintName("fk_catalog_pricing_price_list_areas_price_list")
			.OnDelete(DeleteBehavior.Cascade);

		builder.HasOne<MapSpot>()
			.WithMany()
			.HasForeignKey(x => x.SpotId)
			.HasConstraintName("fk_catalog_pricing_price_list_areas_spot")
			.OnDelete(DeleteBehavior.Cascade);
	}
}
