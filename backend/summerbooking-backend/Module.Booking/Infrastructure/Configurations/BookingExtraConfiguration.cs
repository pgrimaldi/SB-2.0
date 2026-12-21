using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Booking.Domain.Entities;

namespace Module.Booking.Infrastructure.Configurations;

public sealed class BookingExtraConfiguration : IEntityTypeConfiguration<BookingExtra>
{
	public void Configure(EntityTypeBuilder<BookingExtra> builder)
	{
		builder.ToTable("reservation_extras", "booking", t =>
		{
			t.HasComment("Extra di una prenotazione: voci aggiunte dal gestore che aumentano il dovuto, ciascuna con la sua aliquota IVA.");
			t.HasCheckConstraint("ck_booking_reservation_extras_amount", "amount > 0");
			t.HasCheckConstraint("ck_booking_reservation_extras_vat_rate", "vat_rate IN (22, 10, 4, 0)");
		});

		builder.HasKey(x => x.Id).HasName("pk_booking_reservation_extras");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();
		builder.Property(x => x.PublicId).HasColumnName("public_id").ValueGeneratedNever().IsRequired()
			.HasDefaultValueSql("gen_random_uuid()").HasComment("Id pubblico dell'extra nelle API.");
		builder.Property(x => x.ReservationId).HasColumnName("reservation_id").IsRequired().HasComment("Prenotazione a cui l'extra si aggiunge.");
		builder.Property(x => x.PropertyId).HasColumnName("property_id").IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema");
		builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(BookingExtra.DescriptionMaxLength).IsRequired()
			.HasComment("Descrizione dell'extra scritta dal gestore.");
		builder.Property(x => x.Amount).HasColumnName("amount").HasColumnType("numeric(12,2)").IsRequired()
			.HasComment("Importo IVA compresa che si aggiunge al totale della prenotazione.");
		builder.Property(x => x.VatRate).HasColumnName("vat_rate").HasColumnType("numeric(5,2)").IsRequired()
			.HasComment("Aliquota IVA % scelta dal gestore (22, 10, 4 o 0).");
		builder.Property(x => x.ExtraDate).HasColumnName("extra_date").IsRequired().HasComment("Giorno dell'extra (ora italiana).");
		builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(BookingExtra.NoteMaxLength).HasComment("Nota libera del gestore.");
		builder.Property(x => x.PaymentEntryId).HasColumnName("payment_entry_id")
			.HasComment("Movimento di Payment registrato quando l'extra è stato segnato pagato alla creazione, copiato — nessuna FK cross-schema; NULL = non pagato a parte.");
		builder.Property(x => x.CreatedByUserId).HasColumnName("created_by_user_id")
			.HasComment("public_id di identity.access_users (chi l'ha aggiunto), copiato — nessuna FK cross-schema");
		builder.Property(x => x.UpdatedByUserId).HasColumnName("updated_by_user_id")
			.HasComment("public_id di identity.access_users (chi l'ha modificato per ultimo), copiato — nessuna FK cross-schema");
		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired().HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()").IsRequired().HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasComment("Soft-delete: extra tolto dal gestore, non conta più nel totale.");

		builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("uq_booking_reservation_extras_public_id");
		builder.HasIndex(x => x.ReservationId).HasFilter("deleted_at IS NULL").HasDatabaseName("ix_booking_reservation_extras_reservation");

		builder.HasOne(x => x.Reservation).WithMany().HasForeignKey(x => x.ReservationId)
			.HasConstraintName("fk_booking_reservation_extras_reservation").OnDelete(DeleteBehavior.Cascade);
	}
}
