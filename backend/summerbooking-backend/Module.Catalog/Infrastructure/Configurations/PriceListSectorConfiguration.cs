using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="PriceListSector"/> su catalog.pricing_price_list_sectors.</summary>
public sealed class PriceListSectorConfiguration : IEntityTypeConfiguration<PriceListSector>
{
	public void Configure(EntityTypeBuilder<PriceListSector> builder)
	{
		builder.ToTable("pricing_price_list_sectors", "catalog", t => t.HasComment("File/settori in cui si vende un listino limitato (is_sector_restricted)."));

		builder.HasKey(x => x.Id).HasName("pk_catalog_pricing_price_list_sectors");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PriceListId)
			.HasColumnName("price_list_id")
			.IsRequired()
			.HasComment("Listino.");

		builder.Property(x => x.SectorId)
			.HasColumnName("sector_id")
			.IsRequired()
			.HasComment("Fila/settore abilitato.");

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired().HasDefaultValueSql("now()").HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").IsRequired().HasDefaultValueSql("now()").HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasComment("Soft-delete.");

		builder.HasIndex(x => new { x.PriceListId, x.SectorId })
			.IsUnique()
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("uq_catalog_pricing_price_list_sectors_sector");

		builder.HasIndex(x => x.SectorId)
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_catalog_pricing_price_list_sectors_sector");

		builder.HasOne<PriceList>()
			.WithMany(p => p.EnabledSectors)
			.HasForeignKey(x => x.PriceListId)
			.HasConstraintName("fk_catalog_pricing_price_list_sectors_price_list")
			.OnDelete(DeleteBehavior.Cascade);

		builder.HasOne<MapSector>()
			.WithMany()
			.HasForeignKey(x => x.SectorId)
			.HasConstraintName("fk_catalog_pricing_price_list_sectors_sector")
			.OnDelete(DeleteBehavior.Cascade);
	}
}
