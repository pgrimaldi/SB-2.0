using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>
/// Mapping EF Core di <see cref="PaymentRequestLinkAllocation"/> su payment.request_link_allocations. Applicata dentro
/// <see cref="PaymentRequestLinkConfiguration"/> via OwnsMany, come le righe degli scontrini POS: un
/// <see cref="OwnedNavigationBuilder{TOwner,TDependent}"/> non accetta un IEntityTypeConfiguration.
/// </summary>
public static class PaymentRequestLinkAllocationConfiguration
{
	public static void Configure(OwnedNavigationBuilder<PaymentRequestLink, PaymentRequestLinkAllocation> builder)
	{
		builder.ToTable("request_link_allocations", "payment", t =>
		{
			t.HasComment("Quota di una prenotazione in un link di pagamento di gruppo: a pagamento riuscito ogni prenotazione riceve il suo incasso.");
			t.HasCheckConstraint("ck_payment_request_link_allocations_amount", "amount > 0");
		});

		builder.HasKey(x => x.Id).HasName("pk_payment_request_link_allocations");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		// LinkId come FK reale della relazione owned, senza una colonna ombra in più
		builder.WithOwner().HasForeignKey(x => x.LinkId);

		builder.Property(x => x.LinkId)
			.HasColumnName("link_id")
			.IsRequired()
			.HasComment("Link di pagamento di gruppo a cui la quota appartiene.");

		builder.Property(x => x.ReservationPublicId)
			.HasColumnName("reservation_public_id")
			.IsRequired()
			.HasComment("public_id di booking.booking_reservations, copiato — nessuna FK cross-schema; prenotazione che riceve la quota.");

		builder.Property(x => x.Amount)
			.HasColumnName("amount")
			.HasColumnType("numeric(12,2)")
			.IsRequired()
			.HasComment("Parte dell'importo del link che va alla prenotazione.");

		builder.Property(x => x.BookingNumberSnapshot).HasColumnName("booking_number_snapshot").HasMaxLength(40)
			.HasComment("Numero della prenotazione, copiato da Booking.");
		builder.Property(x => x.SpotLabelsSnapshot).HasColumnName("spot_labels_snapshot").HasMaxLength(PaymentRequestLink.SpotLabelsMaxLength)
			.HasComment("Postazioni della prenotazione, copiate da Booking.");
		builder.Property(x => x.CustomerPublicId).HasColumnName("customer_public_id")
			.HasComment("public_id del cliente a cui va l'incasso (chi paga, se indicato, altrimenti il cliente della prenotazione), copiato — nessuna FK.");
		builder.Property(x => x.CustomerNameSnapshot).HasColumnName("customer_name_snapshot").HasMaxLength(200)
			.HasComment("Nome del cliente della prenotazione, copiato da Booking.");
		builder.Property(x => x.StayFrom).HasColumnName("stay_from").HasComment("Primo giorno della prenotazione.");
		builder.Property(x => x.StayTo).HasColumnName("stay_to").HasComment("Ultimo giorno della prenotazione.");
		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");

		builder.HasIndex(x => new { x.LinkId, x.ReservationPublicId })
			.IsUnique()
			.HasDatabaseName("uq_payment_request_link_allocations_link_reservation");

		builder.HasIndex(x => x.ReservationPublicId)
			.HasDatabaseName("ix_payment_request_link_allocations_reservation");
	}
}
