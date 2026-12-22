using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Booking.Domain.Entities;

namespace Module.Booking.Infrastructure.Configurations;

public sealed class ReservationMoveConfiguration : IEntityTypeConfiguration<ReservationMove>
{
	public void Configure(EntityTypeBuilder<ReservationMove> builder)
	{
		builder.ToTable("reservation_moves", "booking", t =>
		{
			t.HasComment("Spostamenti fatti con «Sposta»: giorni spostati, postazione di partenza e di arrivo con i nomi del momento. Storico: non cambia con la prenotazione.");
			t.HasCheckConstraint("ck_booking_reservation_moves_dates", "to_date >= from_date");
		});

		builder.HasKey(x => x.Id).HasName("pk_booking_reservation_moves");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PublicId)
			.HasColumnName("public_id")
			.IsRequired()
			.HasComment("Id dello spostamento nelle API.");
		builder.HasIndex(x => x.PublicId)
			.IsUnique()
			.HasDatabaseName("uq_booking_reservation_moves_public_id");

		builder.Property(x => x.ReservationId)
			.HasColumnName("reservation_id")
			.IsRequired()
			.HasComment("Prenotazione spostata.");

		builder.Property(x => x.PropertyId)
			.HasColumnName("property_id")
			.IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema; discriminatore tenant.");

		builder.Property(x => x.FromDate)
			.HasColumnName("from_date")
			.HasColumnType("date")
			.IsRequired()
			.HasComment("Primo giorno spostato.");

		builder.Property(x => x.ToDate)
			.HasColumnName("to_date")
			.HasColumnType("date")
			.IsRequired()
			.HasComment("Ultimo giorno spostato.");

		builder.Property(x => x.FromSpotId)
			.HasColumnName("from_spot_id")
			.IsRequired()
			.HasComment("public_id di catalog.map_spots della postazione di partenza, copiato — nessuna FK cross-schema.");

		builder.Property(x => x.FromSpotLabel)
			.HasColumnName("from_spot_label")
			.HasMaxLength(40)
			.HasComment("Nome della postazione di partenza al momento dello spostamento.");

		builder.Property(x => x.FromSectorName)
			.HasColumnName("from_sector_name")
			.HasMaxLength(100)
			.HasComment("Nome del settore di partenza al momento dello spostamento.");

		builder.Property(x => x.ToSpotId)
			.HasColumnName("to_spot_id")
			.IsRequired()
			.HasComment("public_id di catalog.map_spots della postazione di arrivo, copiato — nessuna FK cross-schema.");

		builder.Property(x => x.ToSpotLabel)
			.HasColumnName("to_spot_label")
			.HasMaxLength(40)
			.HasComment("Nome della postazione di arrivo al momento dello spostamento.");

		builder.Property(x => x.ToSectorName)
			.HasColumnName("to_sector_name")
			.HasMaxLength(100)
			.HasComment("Nome del settore di arrivo al momento dello spostamento.");

		builder.Property(x => x.MovedAt)
			.HasColumnName("moved_at")
			.IsRequired()
			.HasComment("Quando è stato fatto lo spostamento.");

		builder.Property(x => x.MovedByUserId)
			.HasColumnName("moved_by_user_id")
			.HasComment("public_id di identity.access_users, copiato dal token — chi ha spostato.");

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

		builder.HasOne(x => x.Reservation)
			.WithMany()
			.HasForeignKey(x => x.ReservationId)
			.HasConstraintName("fk_booking_reservation_moves_reservation")
			.OnDelete(DeleteBehavior.Cascade);

		builder.HasIndex(x => new { x.ReservationId, x.MovedAt })
			.HasDatabaseName("ix_booking_reservation_moves_reservation_moved_at");
	}
}
