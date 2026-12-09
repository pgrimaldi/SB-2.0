using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="PriceListReducedSeason"/> su catalog.pricing_price_list_reduced_seasons.</summary>
public sealed class PriceListReducedSeasonConfiguration : IEntityTypeConfiguration<PriceListReducedSeason>
{
	public void Configure(EntityTypeBuilder<PriceListReducedSeason> builder)
	{
		builder.ToTable("pricing_price_list_reduced_seasons", "catalog", t => t.HasComment("Prezzi stagionali ridotti legati a un pacchetto, anche senza prezzi."));

		builder.HasKey(x => x.Id).HasName("pk_catalog_pricing_price_list_reduced_seasons");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PriceListId)
			.HasColumnName("price_list_id")
			.IsRequired()
			.HasComment("Listino.");

		builder.Property(x => x.ReducedSeasonId)
			.HasColumnName("reduced_season_id")
			.IsRequired()
			.HasComment("Prezzo stagionale ridotto (pricing_reduced_seasons).");

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired().HasDefaultValueSql("now()").HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").IsRequired().HasDefaultValueSql("now()").HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasComment("Soft-delete.");

		builder.HasIndex(x => new { x.PriceListId, x.ReducedSeasonId })
			.IsUnique()
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("uq_catalog_pricing_price_list_reduced_seasons_reduced_season");

		builder.HasIndex(x => x.ReducedSeasonId)
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_catalog_pricing_price_list_reduced_seasons_reduced_season");

		builder.HasOne<PriceList>()
			.WithMany(p => p.ReducedSeasonLinks)
			.HasForeignKey(x => x.PriceListId)
			.HasConstraintName("fk_catalog_pricing_price_list_reduced_seasons_price_list")
			.OnDelete(DeleteBehavior.Cascade);

		builder.HasOne<ReducedSeason>()
			.WithMany()
			.HasForeignKey(x => x.ReducedSeasonId)
			.HasConstraintName("fk_catalog_pricing_price_list_reduced_seasons_reduced_season")
			.OnDelete(DeleteBehavior.Cascade);
	}
}
