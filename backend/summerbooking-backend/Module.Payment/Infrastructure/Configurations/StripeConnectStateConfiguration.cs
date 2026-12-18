using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="StripeConnectState"/> su payment.stripe_connect_states.</summary>
public sealed class StripeConnectStateConfiguration : IEntityTypeConfiguration<StripeConnectState>
{
	public void Configure(EntityTypeBuilder<StripeConnectState> builder)
	{
		builder.ToTable("stripe_connect_states", "payment", t => t.HasComment(
			"Valori state del collegamento OAuth a Stripe: creati dal server, legati a utente e stabilimento, validi 10 minuti, " +
			"una volta sola."));

		builder.HasKey(x => x.Id).HasName("pk_payment_stripe_connect_states");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();
		builder.Property(x => x.State).HasColumnName("state").HasMaxLength(64).IsRequired()
			.HasComment("Valore casuale restituito al front e rimandato da Stripe.");
		builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired().HasComment("Utente che ha avviato il collegamento.");
		builder.Property(x => x.PropertyId).HasColumnName("property_id").IsRequired().HasComment("Stabilimento da collegare.");
		builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").IsRequired().HasComment("Oltre questo momento non vale più.");
		builder.Property(x => x.UsedAt).HasColumnName("used_at").HasComment("Usato: non vale più.");
		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");

		builder.HasIndex(x => x.State).IsUnique().HasDatabaseName("uq_payment_stripe_connect_states_state");
		builder.HasIndex(x => x.ExpiresAt).HasDatabaseName("ix_payment_stripe_connect_states_expires");
	}
}
