using Microsoft.EntityFrameworkCore;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>
/// Evento fra moduli in attesa di consegna, nella tabella <c>outbox_messages</c> dello schema del modulo che lo ha
/// pubblicato. Si salva nella stessa transazione dell'azione che lo genera: se l'azione c'e', l'evento c'e'.
/// </summary>
public sealed class OutboxMessage
{
	private OutboxMessage()
	{
	}

	/// <summary>Id dell'evento (<c>EventId</c>): i gestori lo usano per non applicarlo due volte.</summary>
	public Guid Id { get; private set; }

	/// <summary>Nome completo del tipo dell'evento, chiave di <see cref="IntegrationEventTypes"/>.</summary>
	public string EventType { get; private set; } = "";

	/// <summary>L'evento serializzato in JSON.</summary>
	public string Payload { get; private set; } = "";

	public DateTime OccurredAt { get; private set; }

	public DateTime CreatedAt { get; private set; }

	/// <summary>Quando il dispatcher puo' prenderlo: subito, dopo una pausa (consegna gia' in corso) o dopo un errore.</summary>
	public DateTime NextAttemptAt { get; private set; }

	public int Attempts { get; private set; }

	/// <summary>Gestori che lo hanno gia' ricevuto: a un nuovo tentativo si salta chi l'ha avuto.</summary>
	public List<string> DeliveredHandlers { get; private set; } = [];

	public string? LastError { get; private set; }

	/// <summary>Consegnato a tutti i gestori.</summary>
	public DateTime? ProcessedAt { get; private set; }

	/// <summary>Tentativi esauriti: resta in tabella per l'analisi, il dispatcher non lo riprende.</summary>
	public DateTime? FailedAt { get; private set; }

	internal static OutboxMessage Create(Guid id, string eventType, string payload, DateTime occurredAt, DateTime now, DateTime nextAttemptAt)
		=> new()
		{
			Id = id,
			EventType = eventType,
			Payload = payload,
			OccurredAt = occurredAt,
			CreatedAt = now,
			NextAttemptAt = nextAttemptAt,
		};
}

/// <summary>Mappatura della tabella dell'outbox, identica in ogni schema.</summary>
public static class OutboxModel
{
	public const string Table = "outbox_messages";

	/// <summary>Da chiamare in <c>OnModelCreating</c> del DbContext del modulo, dopo <c>HasDefaultSchema</c>.</summary>
	public static ModelBuilder AddOutbox(this ModelBuilder modelBuilder, string schema)
	{
		modelBuilder.Entity<OutboxMessage>(b =>
		{
			b.ToTable(Table, schema, t => t.HasComment(
				"Eventi verso gli altri moduli in attesa di consegna, salvati nella stessa transazione dell'azione che li genera."));
			b.HasKey(x => x.Id).HasName($"pk_{schema}_{Table}");
			b.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever().HasComment("Id dell'evento (EventId).");
			b.Property(x => x.EventType).HasColumnName("event_type").HasMaxLength(300).IsRequired()
				.HasComment("Nome completo del tipo dell'evento.");
			b.Property(x => x.Payload).HasColumnName("payload").HasColumnType("jsonb").IsRequired()
				.HasComment("Evento serializzato.");
			b.Property(x => x.OccurredAt).HasColumnName("occurred_at").HasComment("Istante dell'evento.");
			b.Property(x => x.CreatedAt).HasColumnName("created_at").HasComment("Istante di scrittura nell'outbox.");
			b.Property(x => x.NextAttemptAt).HasColumnName("next_attempt_at")
				.HasComment("Da quando il dispatcher puo' consegnarlo.");
			b.Property(x => x.Attempts).HasColumnName("attempts").HasDefaultValueSql("0")
				.HasComment("Tentativi di consegna falliti.");
			b.Property(x => x.DeliveredHandlers).HasColumnName("delivered_handlers").HasColumnType("text[]")
				.HasDefaultValueSql("'{}'::text[]").HasComment("Gestori che lo hanno gia' ricevuto.");
			b.Property(x => x.LastError).HasColumnName("last_error").HasMaxLength(2000)
				.HasComment("Ultimo errore di consegna.");
			b.Property(x => x.ProcessedAt).HasColumnName("processed_at").HasComment("Consegnato a tutti i gestori.");
			b.Property(x => x.FailedAt).HasColumnName("failed_at").HasComment("Tentativi esauriti: non si riprova piu'.");
			b.HasIndex(x => x.NextAttemptAt)
				.HasDatabaseName($"ix_{schema}_{Table}_due")
				.HasFilter("processed_at IS NULL AND failed_at IS NULL");
			b.HasIndex(x => x.ProcessedAt)
				.HasDatabaseName($"ix_{schema}_{Table}_processed")
				.HasFilter("processed_at IS NOT NULL");
		});
		return modelBuilder;
	}
}
