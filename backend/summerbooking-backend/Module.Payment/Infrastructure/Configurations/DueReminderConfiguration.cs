using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="DueReminder"/> su payment.due_reminders.</summary>
public sealed class DueReminderConfiguration : IEntityTypeConfiguration<DueReminder>
{
	public void Configure(EntityTypeBuilder<DueReminder> builder)
	{
		builder.ToTable("due_reminders", "payment", t =>
		{
			t.HasComment("Scadenziario: promemoria liberi di importi da ricevere o da pagare, senza legami con prenotazioni e incassi.");
			t.HasCheckConstraint("ck_payment_due_reminders_amount", "amount > 0");
			t.HasCheckConstraint("ck_payment_due_reminders_repeat", "repeat_every_days IS NULL OR repeat_every_days > 0");
		});

		builder.HasKey(x => x.Id).HasName("pk_payment_due_reminders");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PublicId).HasColumnName("public_id").ValueGeneratedNever().IsRequired()
			.HasComment("Id pubblico del promemoria.");
		builder.Property(x => x.PropertyId).HasColumnName("property_id").IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema.");
		builder.Property(x => x.Kind)
			.HasColumnName("kind")
			.HasColumnType("payment.due_reminder_kind")
			.IsRequired()
			.HasComment("Da ricevere (receivable) o da pagare (payable).");
		builder.Property(x => x.Status)
			.HasColumnName("status")
			.HasColumnType("payment.due_reminder_status")
			.IsRequired()
			.HasComment("Pagato o no: lo cambia solo il gestore.");
		builder.Property(x => x.CustomerId).HasColumnName("customer_id")
			.HasComment("public_id di identity.customer_customers, copiato — nessuna FK cross-schema; facoltativo.");
		builder.Property(x => x.CounterpartyName).HasColumnName("counterparty_name").HasMaxLength(160).IsRequired()
			.HasComment("Con chi è il conto, come lo ha scritto il gestore.");
		builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(500)
			.HasComment("Per cosa è il pagamento.");
		builder.Property(x => x.Amount).HasColumnName("amount").HasColumnType("numeric(12,2)").IsRequired()
			.HasComment("Importo in euro.");
		builder.Property(x => x.DueDate).HasColumnName("due_date").IsRequired()
			.HasComment("Giorno di scadenza (calendario italiano).");
		builder.Property(x => x.RepeatEveryDays).HasColumnName("repeat_every_days")
			.HasComment("Scadenza che si ripete: segnata pagata, ne nasce una nuova dopo questi giorni.");
		builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(1000)
			.HasComment("Nota libera.");
		builder.Property(x => x.PaidAt).HasColumnName("paid_at")
			.HasComment("Quando è stato segnato pagato.");
		builder.Property(x => x.DueSoonNotifiedAt).HasColumnName("due_soon_notified_at")
			.HasComment("Avviso di scadenza vicina mandato; si azzera cambiando la data.");
		builder.Property(x => x.OverdueNotifications).HasColumnName("overdue_notifications").IsRequired()
			.HasComment("Avvisi di scadenza superata mandati per la data attuale.");
		builder.Property(x => x.LastOverdueNotifiedAt).HasColumnName("last_overdue_notified_at")
			.HasComment("Ultimo avviso di scadenza superata.");
		builder.Property(x => x.CreatedByUserId).HasColumnName("created_by_user_id")
			.HasComment("public_id di identity.access_users, copiato — nessuna FK cross-schema.");
		builder.Property(x => x.Version).IsRowVersion();
		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at")
			.HasComment("Eliminato dal gestore.");

		builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("uq_payment_due_reminders_public_id");
		builder.HasIndex(x => new { x.PropertyId, x.DueDate })
			.HasFilter("deleted_at IS NULL")
			.HasDatabaseName("ix_payment_due_reminders_property_due");
		builder.HasIndex(x => x.DueDate)
			.HasFilter("deleted_at IS NULL AND status = 'unpaid'")
			.HasDatabaseName("ix_payment_due_reminders_unpaid_due");
	}
}
