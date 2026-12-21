using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="LedgerEntry"/> su payment.ledger_entries.</summary>
public sealed class LedgerEntryConfiguration : IEntityTypeConfiguration<LedgerEntry>
{
	public void Configure(EntityTypeBuilder<LedgerEntry> builder)
	{
		builder.ToTable("ledger_entries", "payment", t =>
		{
			t.HasComment("Movimento di incasso/acconto/spesa/rimborso/rettifica relativo a una prenotazione; append-only: un annullo è un movimento di storno.");
			t.HasCheckConstraint("ck_payment_ledger_entries_gross_amount", "gross_amount > 0");
		});

		builder.HasKey(x => x.Id).HasName("pk_payment_ledger_entries");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PublicId)
			.HasColumnName("public_id")
			.ValueGeneratedNever()
			.IsRequired()
			.HasComment("Id pubblico stabile, copiato cross-modulo (Fiskaly, righe payments[] dello scontrino; export contabile).");

		builder.Property(x => x.PropertyId)
			.HasColumnName("property_id")
			.IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema; stabilimento che incassa.");

		builder.Property(x => x.ReservationPublicId)
			.HasColumnName("reservation_public_id")
			.HasComment("public_id di booking.booking_reservations, copiato — nessuna FK cross-schema; prenotazione del movimento.");

		builder.Property(x => x.AgreementLinePublicId)
			.HasColumnName("agreement_line_public_id")
			.HasComment("public_id di booking.booking_agreement_lines, copiato — nessuna FK cross-schema; valorizzato per addebiti reali su voucher di una convenzione.");

		builder.Property(x => x.EntryType)
			.HasColumnName("entry_type")
			.HasColumnType("payment.ledger_entry_type")
			.HasDefaultValueSql("'payment'")
			// Il default del database non è il valore 0 dell'enum (deposit): senza sentinella EF non invierebbe deposit.
			.HasSentinel((LedgerEntryType)(-1))
			.IsRequired()
			.HasComment("Natura del movimento: acconto, incasso, spesa cliente, rimborso o rettifica.");

		builder.Property(x => x.Direction)
			.HasColumnName("direction")
			.HasColumnType("payment.ledger_direction")
			.HasDefaultValueSql("'in'")
			.IsRequired()
			.HasComment("Verso del denaro rispetto allo stabilimento; gli importi restano sempre positivi.");

		builder.Property(x => x.PaymentMode)
			.HasColumnName("payment_mode")
			.HasColumnType("payment.payment_mode")
			.HasComment("Modalità con cui è avvenuto il movimento; NULL se il gestore non l'ha indicata o sui movimenti importati non normalizzabili.");

		builder.Property(x => x.Source)
			.HasColumnName("source")
			.HasColumnType("payment.ledger_source")
			.HasDefaultValueSql("'manual'")
			.IsRequired()
			.HasComment("Da dove nasce il movimento (cassa manuale, gateway online, link, POS, borsellino, convenzione).");

		builder.Property(x => x.SourceRefId)
			.HasColumnName("source_ref_id")
			.HasComment("Id interno della riga di origine nello schema payment (charge, request link, pos charge, wallet transaction), tipo determinato da source; NULL se source = manual.");

		builder.Property(x => x.GrossAmount)
			.HasColumnName("gross_amount")
			.HasColumnType("numeric(12,2)")
			.IsRequired()
			.HasComputedColumnSql("net_amount + vat_amount", stored: true)
			.HasComment("Importo lordo del movimento, IVA inclusa — colonna generata (net_amount + " +
				"vat_amount). Sola lettura: le rettifiche contabili sono un nuovo movimento con " +
				"entry_kind = 'adjustment', mai un UPDATE dell'importo esistente.");

		builder.Property(x => x.NetAmount)
			.HasColumnName("net_amount")
			.HasColumnType("numeric(12,2)")
			.IsRequired()
			.HasComment("Imponibile del movimento.");

		builder.Property(x => x.VatAmount)
			.HasColumnName("vat_amount")
			.HasColumnType("numeric(12,2)")
			.IsRequired()
			.HasComment("Quota IVA del movimento.");

		builder.Property(x => x.VatRate)
			.HasColumnName("vat_rate")
			.HasColumnType("numeric(5,2)")
			.IsRequired()
			.HasComment("Aliquota IVA % applicata; se il movimento copre aliquote miste è la prevalente, il dettaglio sta nelle Lines.");

		builder.Property(x => x.Currency)
			.HasColumnName("currency")
			.HasColumnType("char(3)")
			.HasDefaultValue("EUR")
			.IsRequired()
			.HasComment("Valuta ISO 4217.");

		builder.Property(x => x.CustomerPublicId)
			.HasColumnName("customer_public_id")
			.HasComment("public_id di identity.customer_customers, copiato — nessuna FK cross-schema; cliente del movimento (riferimento vivo).");

		builder.Property(x => x.CustomerNameSnapshot)
			.HasColumnName("customer_name_snapshot")
			.HasMaxLength(160)
			.HasComment("Nome cliente congelato al momento del movimento (fatto fiscale), accanto al riferimento vivo customer_public_id.");

		builder.Property(x => x.CustomerEmailSnapshot)
			.HasColumnName("customer_email_snapshot")
			.HasMaxLength(180)
			.HasComment("Email cliente congelata al momento del movimento.");

		builder.Property(x => x.CustomerPhoneSnapshot)
			.HasColumnName("customer_phone_snapshot")
			.HasMaxLength(40)
			.HasComment("Telefono cliente congelato al momento del movimento.");

		builder.Property(x => x.RecordedByUserId)
			.HasColumnName("recorded_by_user_id")
			.HasComment("public_id di identity.access_users, copiato — nessuna FK cross-schema; operatore che ha registrato il movimento manuale (audit fiscale).");

		builder.Property(x => x.OccurredAt)
			.HasColumnName("occurred_at")
			.HasDefaultValueSql("now()")
			.IsRequired()
			.HasComment("Data/ora contabile del movimento, decorrenza retention.");

		builder.Property(x => x.StayFrom)
			.HasColumnName("stay_from")
			.HasComment("Inizio del soggiorno/servizio, denormalizzato per export contabile e filtri stagionali.");

		builder.Property(x => x.StayTo)
			.HasColumnName("stay_to")
			.HasComment("Fine del soggiorno/servizio, denormalizzato per export contabile e filtri stagionali.");

		builder.Property(x => x.ReversedEntryId)
			.HasColumnName("reversed_entry_id")
			.HasComment("Storno: id del movimento annullato da questa riga; il movimento annullato resta invariato. Al massimo uno storno per movimento.");

		builder.Property(x => x.IdempotencyKey)
			.HasColumnName("idempotency_key")
			.HasMaxLength(120)
			.HasComment("Chiave dei movimenti che la stessa operazione non deve creare due volte (rimborsi di richieste contemporanee); unica nello stabilimento.");

		builder.Property(x => x.Note)
			.HasColumnName("note")
			.HasMaxLength(500)
			.HasComment("Nota libera del gestore sul movimento.");

		builder.Property(x => x.BookingNumberSnapshot)
			.HasColumnName("booking_number_snapshot")
			.HasMaxLength(40)
			.HasComment("Numero della prenotazione copiato da Booking per l'elenco «Transazioni» (ricerca e ordinamento senza join fra schemi).");

		builder.Property(x => x.SpotLabelsSnapshot)
			.HasColumnName("spot_labels_snapshot")
			.HasMaxLength(500)
			.HasComment("Postazioni della prenotazione copiate da Booking, separate da virgola, per l'elenco «Transazioni».");

		builder.Property(x => x.ReplacesEntryId)
			.HasColumnName("replaces_entry_id")
			.HasComment("Modifica: id del movimento sostituito da questa riga (quello sostituito ha il suo storno). Al massimo una sostituzione per movimento.");

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at")
			.HasComment("Esposto per uniformità: append-only (una correzione è una nuova riga adjustment, sempre NULL).");

		builder.HasIndex(x => x.PublicId)
			.IsUnique()
			.HasDatabaseName("uq_payment_ledger_entries_public_id");

		builder.HasIndex(x => new { x.ReservationPublicId, x.OccurredAt })
			.HasDatabaseName("ix_payment_ledger_entries_reservation");

		builder.HasIndex(x => new { x.PropertyId, x.OccurredAt })
			.HasDatabaseName("ix_payment_ledger_entries_property_date");

		builder.HasIndex(x => new { x.PropertyId, x.PaymentMode, x.OccurredAt })
			.HasDatabaseName("ix_payment_ledger_entries_property_mode_date");

		builder.HasIndex(x => new { x.Source, x.SourceRefId })
			.HasDatabaseName("ix_payment_ledger_entries_source_ref");

		builder.HasIndex(x => x.AgreementLinePublicId)
			.HasFilter("agreement_line_public_id IS NOT NULL")
			.HasDatabaseName("ix_payment_ledger_entries_agreement_line");

		builder.HasOne<LedgerEntry>()
			.WithMany()
			.HasForeignKey(x => x.ReversedEntryId)
			.HasConstraintName("fk_payment_ledger_entries_reversed_entry")
			.OnDelete(DeleteBehavior.Restrict);

		builder.HasIndex(x => x.ReversedEntryId)
			.IsUnique()
			.HasFilter("reversed_entry_id IS NOT NULL")
			.HasDatabaseName("uq_payment_ledger_entries_reversed_entry");

		builder.HasIndex(x => new { x.PropertyId, x.IdempotencyKey })
			.IsUnique()
			.HasFilter("idempotency_key IS NOT NULL")
			.HasDatabaseName("uq_payment_ledger_entries_idempotency_key");

		builder.HasOne<LedgerEntry>()
			.WithMany()
			.HasForeignKey(x => x.ReplacesEntryId)
			.HasConstraintName("fk_payment_ledger_entries_replaces_entry")
			.OnDelete(DeleteBehavior.Restrict);

		builder.HasIndex(x => x.ReplacesEntryId)
			.IsUnique()
			.HasFilter("replaces_entry_id IS NOT NULL")
			.HasDatabaseName("uq_payment_ledger_entries_replaces_entry");

		builder.OwnsMany(x => x.Lines, lines => LedgerEntryLineConfiguration.Configure(lines));
	}
}
