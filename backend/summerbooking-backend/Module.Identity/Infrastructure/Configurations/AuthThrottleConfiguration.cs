using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Identity.Domain.Entities;

namespace Module.Identity.Infrastructure.Configurations;

public sealed class AuthThrottleConfiguration : IEntityTypeConfiguration<AuthThrottle>
{
	public void Configure(EntityTypeBuilder<AuthThrottle> builder)
	{
		builder.ToTable("access_auth_throttles", "identity", t => t.HasComment(
			"Contatori dei tentativi falliti (login per utente+IP e per utente, secondo fattore, client partner) con l'attesa imposta."));

		builder.HasKey(x => x.Id).HasName("pk_identity_access_auth_throttles");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.Key)
			.HasColumnName("key")
			.HasMaxLength(400)
			.IsRequired()
			.HasComment("Chiave del contatore: tipo e soggetto (es. utente+IP, utente, client partner).");

		builder.Property(x => x.FailureCount)
			.HasColumnName("failure_count")
			.IsRequired()
			.HasDefaultValue(0)
			.HasComment("Fallimenti contati dall'inizio della finestra corrente.");

		builder.Property(x => x.LastFailureAt)
			.HasColumnName("last_failure_at")
			.IsRequired()
			.HasComment("Ultimo fallimento: senza fallimenti per tutta la finestra il conteggio riparte.");

		builder.Property(x => x.BlockedUntil)
			.HasColumnName("blocked_until")
			.HasComment("Fino a quando i tentativi con questa chiave sono rifiutati senza essere verificati.");

		// created_at / updated_at: converter UTC e commenti da convenzione comune. Nessun deleted_at.

		builder.HasIndex(x => x.Key)
			.IsUnique()
			.HasDatabaseName("uq_identity_access_auth_throttles_key");

		builder.HasIndex(x => x.LastFailureAt)
			.HasDatabaseName("ix_identity_access_auth_throttles_last_failure_at");
	}
}
