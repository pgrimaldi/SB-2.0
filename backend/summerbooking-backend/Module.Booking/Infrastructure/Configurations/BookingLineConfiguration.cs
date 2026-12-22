using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Booking.Domain.Entities;

namespace Module.Booking.Infrastructure.Configurations;

public sealed class BookingLineConfiguration : IEntityTypeConfiguration<BookingLine>
{
	public void Configure(EntityTypeBuilder<BookingLine> builder)
	{
		builder.ToTable("lines", "booking", t =>
		{
			t.HasComment("Riga dell'aggregato Prenotazione: una postazione per un intervallo di date contiguo e una fascia oraria.");
			t.HasCheckConstraint("ck_booking_lines_dates", "end_date >= start_date");
			t.HasCheckConstraint("ck_booking_lines_quantity", "quantity >= 1");
		});

		builder.HasKey(x => x.Id).HasName("pk_booking_lines");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PublicId)
			.HasColumnName("public_id")
			.ValueGeneratedNever()
			.IsRequired()
			.HasComment("Id pubblico stabile della riga, copiato cross-modulo da Payment (righe economiche) e Fiskaly (line item scontrino).");

		builder.Property(x => x.ReservationId)
			.HasColumnName("reservation_id")
			.IsRequired()
			.HasComment("Prenotazione (testata) a cui appartiene la riga.");

		builder.Property(x => x.BookingLineNumber)
			.HasColumnName("booking_line_number")
			.HasMaxLength(48)
			.IsRequired()
			.HasComment("Numero riga leggibile, subordinato al booking_number della testata (es. 10795-0000012345-01).");

		builder.Property(x => x.BookingNumber)
			.HasColumnName("booking_number")
			.HasMaxLength(40)
			.IsRequired()
			.HasComment("Numero prenotazione copiato dalla testata, per correlazioni dirette con Payment/Fiskaly senza join.");

		builder.Property(x => x.PropertyId)
			.HasColumnName("property_id")
			.IsRequired()
			.HasComment("public_id di catalog.properties, copiato dalla testata — nessuna FK cross-schema.");

		builder.Property(x => x.ResourceId)
			.HasColumnName("resource_id")
			.HasComment("public_id di catalog.map_spots, copiato — la postazione prenotata; NULL per le righe ad area.");

		builder.Property(x => x.SpotLabelSnapshot)
			.HasColumnName("spot_label_snapshot")
			.HasMaxLength(40)
			.HasComment("Etichetta della postazione congelata al momento della prenotazione.");

		builder.Property(x => x.SpotTypeSnapshot)
			.HasColumnName("spot_type_snapshot")
			.HasMaxLength(32)
			.HasComment("Tipo della postazione al momento della prenotazione (codice di catalog.map_spots): il ricollegamento dopo «Reimposta mappa» vale solo con lo stesso tipo.");

		builder.Property(x => x.SpotRowSnapshot)
			.HasColumnName("spot_row_snapshot")
			.HasComment("Fila della postazione nel reticolo della mappa, per il ricollegamento per posizione.");

		builder.Property(x => x.SpotColumnSnapshot)
			.HasColumnName("spot_column_snapshot")
			.HasComment("Colonna della postazione nel reticolo della mappa, per il ricollegamento per posizione.");

		builder.Property(x => x.ManualPrice)
			.HasColumnName("manual_price")
			.HasColumnType("numeric(12,2)")
			.HasComment("Prezzo del pacchetto scritto a mano; si perde cambiando le date della riga.");

		builder.Property(x => x.SectorId)
			.HasColumnName("sector_id")
			.HasComment("public_id di catalog.map_sectors, copiato — settore contro cui è stata calcolata la tariffa.");

		builder.Property(x => x.SectorLabelSnapshot)
			.HasColumnName("sector_label_snapshot")
			.HasMaxLength(100)
			.HasComment("Etichetta del settore/fila congelata al momento della prenotazione.");

		builder.Property(x => x.PriceListId)
			.HasColumnName("price_list_id")
			.HasComment("public_id di catalog.pricing_price_lists, copiato — voce di listino (pacchetto) applicata alla riga.");

		builder.Property(x => x.PackageNameSnapshot)
			.HasColumnName("package_name_snapshot")
			.HasMaxLength(255)
			.HasComment("Nome del pacchetto congelato al momento della prenotazione.");

		builder.Property(x => x.StartDate)
			.HasColumnName("start_date")
			.HasColumnType("date")
			.IsRequired()
			.HasComment("Inizio dell'intervallo contiguo coperto dalla riga (incluso).");

		builder.Property(x => x.EndDate)
			.HasColumnName("end_date")
			.HasColumnType("date")
			.IsRequired()
			.HasComment("Fine dell'intervallo contiguo coperto dalla riga (incluso).");

		builder.Property(x => x.BookingPeriod)
			.HasColumnName("booking_period")
			.HasColumnType("booking.day_period")
			.IsRequired()
			.HasDefaultValueSql("'full_day'")
			.HasComment("Fascia oraria della riga.");

		builder.Property(x => x.Quantity)
			.HasColumnName("quantity")
			.HasColumnType("smallint")
			.IsRequired()
			.HasDefaultValue((short)1)
			.HasComment("Numero di postazioni coperte dalla riga; > 1 solo per riga ad area.");

		builder.Property(x => x.LinePrice)
			.HasColumnName("line_price")
			.HasColumnType("numeric(12,2)")
			.IsRequired()
			.HasDefaultValue(0m)
			.HasComment("Prezzo bloccato della riga (pacchetto), al netto degli articoli aggiuntivi.");

		builder.Property(x => x.IsSplit)
			.HasColumnName("is_split")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("La riga fa parte di una prenotazione split-location.");

		builder.Property(x => x.IsPriceLocked)
			.HasColumnName("is_price_locked")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("Prezzo già concordato (righe venute dal vecchio gestionale): finché la riga resta uguale (postazione, date, fascia, posti, pacchetto, convenzioni e aggiuntivi) tiene line_price e gli importi dei suoi aggiuntivi; cambiandola vale il listino e il blocco si toglie.");

		builder.Property(x => x.IsArea)
			.HasColumnName("is_area")
			.IsRequired()
			.HasDefaultValue(false)
			.HasComment("Prenotazione ad area a capienza (senza postazione puntuale); se true resource_id è NULL.");

		builder.Property(x => x.AreaResourceId)
			.HasColumnName("area_resource_id")
			.HasComment("public_id di catalog.map_spots (spot_type d'area), copiato — l'area occupata quando is_area = true.");

		builder.Property(x => x.AreaSeatCount)
			.HasColumnName("area_seat_count")
			.HasColumnType("smallint")
			.HasComment("Posti occupati nell'area da questa riga (solo se is_area).");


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


		builder.HasIndex(x => x.PublicId)
			.IsUnique()
			.HasDatabaseName("uq_booking_lines_public_id");

		builder.HasIndex(x => x.BookingLineNumber)
			.IsUnique()
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("uq_booking_lines_number");

		builder.HasIndex(x => x.ReservationId)
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_booking_lines_reservation");

		builder.HasIndex(x => new { x.PropertyId, x.ResourceId, x.StartDate, x.EndDate })
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_booking_lines_property_resource_dates");

		// Overload con nome: due HasIndex sulle stesse colonne senza nome sono LO STESSO indice per EF,
		// e il secondo ne sovrascrive nome, filtro e unicità.
		builder.HasIndex(x => new { x.PropertyId, x.StartDate }, "ix_booking_lines_property_stay")
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_booking_lines_property_stay");

		builder.HasIndex(x => x.PriceListId)
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_booking_lines_price_list");

		builder.HasIndex(x => x.BookingNumber)
			.HasDatabaseName("ix_booking_lines_booking_number");

		builder.HasOne(x => x.Reservation)
			.WithMany(r => r.Lines)
			.HasForeignKey(x => x.ReservationId)
			.HasConstraintName("fk_booking_lines_reservation")
			.OnDelete(DeleteBehavior.Cascade);
	}
}
