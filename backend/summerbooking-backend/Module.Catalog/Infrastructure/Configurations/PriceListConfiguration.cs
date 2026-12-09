using Microsoft.EntityFrameworkCore;

using Microsoft.EntityFrameworkCore.Metadata.Builders;

using Module.Catalog.Domain.Entities;

using Module.Catalog.Domain.Enums;



namespace Module.Catalog.Infrastructure.Configurations;



/// <summary>Mapping EF Core di <see cref="PriceList"/> su catalog.pricing_price_lists.</summary>

public sealed class PriceListConfiguration : IEntityTypeConfiguration<PriceList>

{

	public void Configure(EntityTypeBuilder<PriceList> builder)

	{

		builder.ToTable("pricing_price_lists", "catalog", t =>
		{
			t.HasComment("Voce di listino di uno stabilimento: un pacchetto o un articolo aggiuntivo.");
			t.HasCheckConstraint("ck_catalog_pricing_price_lists_vat", "(vat_rate IS NULL) <> (vat_nature IS NULL)");
		});



		builder.HasKey(x => x.Id).HasName("pk_catalog_pricing_price_lists");

		builder.Property(x => x.Id).UseIdentityAlwaysColumn();



		builder.Property(x => x.PublicId)

			.HasColumnName("public_id")

			.ValueGeneratedNever()

			.IsRequired()

			.HasComment("Id pubblico stabile, copiato in Booking booking_lines.price_list_package_id.");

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





		builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("uq_catalog_pricing_price_lists_public_id");

		builder.Property(x => x.MaxAdditionalItems)
			.HasColumnName("max_additional_items")
			.HasComment("Pacchetti: numero massimo di articoli aggiuntivi; NULL = nessun limite.");

		builder.Property(x => x.VatRate)
			.HasColumnName("vat_rate")
			.HasPrecision(5, 2)
			.HasComment("Aliquota IVA in percentuale; NULL = esente, con la natura in vat_nature.");

		builder.Property(x => x.VatNature)
			.HasColumnName("vat_nature")
			.HasColumnType("catalog.vat_nature")
			.HasComment("Natura dell'esenzione IVA (n1..n6), solo senza aliquota.");

		builder.Property(x => x.IsSectorRestricted)
			.HasColumnName("is_sector_restricted")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("Limitato alle file/settori di pricing_price_list_sectors (nessuna riga = nessuna fila); false = tutte.");

		builder.Property(x => x.DefaultLanguage)
			.HasColumnName("default_language")
			.HasColumnType("catalog.content_language")
			.HasDefaultValueSql("'it'")
			.HasSentinel((Shared.Localization.AppLanguage)(-1))
			.IsRequired()
			.HasComment("Lingua del nome (name); le altre lingue stanno nelle traduzioni.");

		builder.Property(x => x.IsOnlineEnabled)
			.HasColumnName("is_online_enabled")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("Scelta «Prenotazioni online» del pannello; la vendita dipende da sales_channel.");

		builder.Property(x => x.IncludedServices)
			.HasColumnName("included_services")
			.HasMaxLength(1000)
			.HasComment("Pacchetti: testo libero dei servizi inclusi.");

		builder.Property(x => x.IsIntermediatePricesIncluded)
			.HasColumnName("is_intermediate_prices_included")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("Prezzi intermedi attivi (pricing_price_list_stay_prices).");

		builder.Property(x => x.IsMapAssignable)
			.HasColumnName("is_map_assignable")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("Articoli aggiuntivi: assegnabile su mappa.");



		builder.Property(x => x.PropertyId)

			.HasColumnName("property_id")

			.IsRequired()

			.HasComment("Stabilimento proprietario della voce di listino.");

		builder.HasOne(x => x.Property)

			.WithMany()

			.HasForeignKey(x => x.PropertyId)

			.HasConstraintName("fk_catalog_pricing_price_lists_property")

			.OnDelete(DeleteBehavior.Cascade);



		builder.Property(x => x.Kind)

			.HasColumnName("kind")

			.HasColumnType("catalog.price_list_kind")

			.IsRequired()

			.HasComment("Tipo di voce: pacchetto o articolo aggiuntivo.");



		builder.Property(x => x.Name)

			.HasColumnName("name")

			.HasMaxLength(255)

			.IsRequired()

			.HasComment("Nome della voce di listino, testo libero digitato dal gestore.");





		builder.Property(x => x.MaxPeople)

			.HasColumnName("max_people")

			.HasComment("Numero massimo di persone coperte dal pacchetto.");



		builder.Property(x => x.CalculationMethodId)

			.HasColumnName("calculation_method_id")

			.HasComment("Metodo di calcolo del prezzo multi-giorno (NULL = non impostato).");

		builder.HasOne(x => x.CalculationMethod)

			.WithMany()

			.HasForeignKey(x => x.CalculationMethodId)

			.HasConstraintName("fk_catalog_pricing_price_lists_calculation_method")

			.OnDelete(DeleteBehavior.Restrict);



		builder.Property(x => x.MonthlySetting)

			.HasColumnName("monthly_setting")

			.HasColumnType("catalog.monthly_setting")


			.HasComment("Come conteggiare la durata 'mese' nel calcolo mensile.");



		builder.Property(x => x.WeekendSetting)

			.HasColumnName("weekend_setting")

			.HasColumnType("catalog.weekend_setting")


			.HasComment("Quali giorni contano come weekend per la tariffa weekend.");



		builder.Property(x => x.SalesChannel)

			.HasColumnName("sales_channel")

			.HasColumnType("catalog.sales_channel")

			.HasDefaultValueSql("'manager_only'")

			.IsRequired()

			.HasComment("Canali su cui la voce è vendibile (gestionale / online / entrambi).");



		builder.Property(x => x.IsDefault)

			.HasColumnName("is_default")

			.HasDefaultValue(false)

			.IsRequired()

			.HasComment("Pacchetto predefinito dello stabilimento (base per prezzo minimo e Revenue Mgmt).");



		builder.Property(x => x.IsDefaultOnline)

			.HasColumnName("is_default_online")

			.HasDefaultValue(false)

			.IsRequired()

			.HasComment("Pacchetto predefinito per il contesto online (semantica da confermare col committente).");



		builder.Property(x => x.IsAreaPackage)

			.HasColumnName("is_area_package")

			.HasDefaultValue(false)

			.IsRequired()

			.HasComment("Il pacchetto copre un'area con più posti anziché una singola postazione.");



		builder.Property(x => x.IsCumulative)

			.HasColumnName("is_cumulative")

			.HasDefaultValue(false)

			.IsRequired()

			.HasComment("Pacchetto cumulabile con altri articoli/sconti (semantica esatta da chiarire).");



		builder.Property(x => x.AllowsPublicHolidays)

			.HasColumnName("allows_public_holidays")

			.HasDefaultValue(false)

			.IsRequired()

			.HasComment("La voce ha una tariffa dedicata per le date festive.");



		builder.Property(x => x.CreatedByUserId)

			.HasColumnName("created_by_user_id")

			.HasComment("public_id di identity_access_users, copiato — nessuna FK cross-schema.");



		builder.HasIndex(x => new { x.PropertyId, x.Kind })

			.HasFilter("deleted_at IS NULL")

			.HasDatabaseName("ix_catalog_pricing_price_lists_property_kind");



		// Overload con nome: due HasIndex sulle stesse colonne senza nome sono LO STESSO indice per EF,
		// e il secondo ne sovrascrive nome, filtro e unicità.
		builder.HasIndex(x => x.PropertyId, "ix_catalog_pricing_price_lists_property_default")

			.HasFilter("is_default AND deleted_at IS NULL")

			.HasDatabaseName("ix_catalog_pricing_price_lists_property_default");



		builder.HasIndex(x => x.PropertyId, "ix_catalog_pricing_price_lists_online")

			.HasFilter("sales_channel <> 'manager_only' AND deleted_at IS NULL")

			.HasDatabaseName("ix_catalog_pricing_price_lists_online");



		builder.HasMany(x => x.Items).WithOne().HasForeignKey("PriceListId");

		builder.HasMany(x => x.SectorPrices).WithOne().HasForeignKey("PriceListId");

		builder.HasMany(x => x.PeriodPrices).WithOne().HasForeignKey("PriceListId");

		builder.HasMany(x => x.DatePrices).WithOne().HasForeignKey("PriceListId");


	}

}

