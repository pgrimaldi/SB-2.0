using BuildingBlocks.Infrastructure.Messaging;
using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Infrastructure;

namespace Module.Payment.Infrastructure;

/// <summary>
/// Contesto di persistenza del modulo Payment, schema PostgreSQL "payment".
/// Nome della classe = solo "DbContext": il namespace la disambigua dagli altri moduli.
/// Mai referenziato fuori da Module.Payment.Infrastructure.
/// </summary>
public sealed class DbContext : Microsoft.EntityFrameworkCore.DbContext
{
	public const string Schema = "payment";

	private readonly IDateTimeProvider _dateTimeProvider;

	public DbContext(DbContextOptions<DbContext> options, IDateTimeProvider dateTimeProvider) : base(options)
	{
		_dateTimeProvider = dateTimeProvider;
	}

	// DbSet<TEntity> di ogni aggregato/entita del modulo — popolati
	// dall'implementazione del modulo, uno per tabella con IEntityTypeConfiguration corrispondente.
	// LedgerEntryLine, PosChargeItem e WalletTransactionItem sono owned type (OwnsMany dentro la
	// Configuration del genitore): nessun DbSet proprio.
	public DbSet<Charge> Charges => Set<Charge>();
	public DbSet<ConnectedAccount> ConnectedAccounts => Set<ConnectedAccount>();
	public DbSet<CustomerGatewayProfile> CustomerGatewayProfiles => Set<CustomerGatewayProfile>();
	public DbSet<GatewayCommissionSetting> GatewayCommissionSettings => Set<GatewayCommissionSetting>();
	public DbSet<LedgerEntry> LedgerEntries => Set<LedgerEntry>();
	public DbSet<PaymentRequestLink> PaymentRequestLinks => Set<PaymentRequestLink>();
	public DbSet<PosCharge> PosCharges => Set<PosCharge>();
	public DbSet<Refund> Refunds => Set<Refund>();
	public DbSet<WalletAccount> WalletAccounts => Set<WalletAccount>();
	public DbSet<WalletTransaction> WalletTransactions => Set<WalletTransaction>();
	public DbSet<WebhookEvent> WebhookEvents => Set<WebhookEvent>();
	public DbSet<DueReminder> DueReminders => Set<DueReminder>();
	public DbSet<PaymentSettings> PaymentSettings => Set<PaymentSettings>();
	public DbSet<StripeConnectState> StripeConnectStates => Set<StripeConnectState>();

	protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
	{
		optionsBuilder.AddInterceptors(new AuditInterceptor(_dateTimeProvider), new SoftDeleteInterceptor(_dateTimeProvider), RowLockInterceptor.Instance);
	}

	protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
	{
		ModuleDbContextConventions.ConfigureUtcDateTimes(configurationBuilder);
	}

	protected override void OnModelCreating(ModelBuilder modelBuilder)
	{
		modelBuilder.HasDefaultSchema(Schema);
		modelBuilder.AddOutbox(Schema);

		// Enum nativi PostgreSQL del modulo (modelBuilder.HasPostgresEnum<TEnum>(Schema, "..."))
		// vanno qui.
		modelBuilder.HasPostgresEnum<TransactionSubject>(Schema, "transaction_subject");
		modelBuilder.HasPostgresEnum<OnlinePaymentType>(Schema, "online_payment_type");
		modelBuilder.HasPostgresEnum<SalesChannel>(Schema, "sales_channel");
		modelBuilder.HasPostgresEnum<ChargeStatus>(Schema, "charge_status");
		modelBuilder.HasPostgresEnum<ConnectOnboardingState>(Schema, "connect_onboarding_state");
		modelBuilder.HasPostgresEnum<LedgerEntryType>(Schema, "ledger_entry_type");
		modelBuilder.HasPostgresEnum<LedgerDirection>(Schema, "ledger_direction");
		modelBuilder.HasPostgresEnum<PaymentMode>(Schema, "payment_mode");
		modelBuilder.HasPostgresEnum<LedgerSource>(Schema, "ledger_source");
		modelBuilder.HasPostgresEnum<LedgerLineKind>(Schema, "ledger_line_kind");
		modelBuilder.HasPostgresEnum<PaymentRequestStatus>(Schema, "payment_request_status");
		modelBuilder.HasPostgresEnum<PaymentRequestOrigin>(Schema, "payment_request_origin");
		modelBuilder.HasPostgresEnum<PosSystem>(Schema, "pos_system");
		modelBuilder.HasPostgresEnum<PosChargeStatus>(Schema, "pos_charge_status");
		modelBuilder.HasPostgresEnum<RefundStatus>(Schema, "refund_status");
		modelBuilder.HasPostgresEnum<RefundReason>(Schema, "refund_reason");
		modelBuilder.HasPostgresEnum<WalletKind>(Schema, "wallet_kind");
		modelBuilder.HasPostgresEnum<WalletStatus>(Schema, "wallet_status");
		modelBuilder.HasPostgresEnum<WalletMovementType>(Schema, "wallet_movement_type");
		modelBuilder.HasPostgresEnum<WalletMovementSource>(Schema, "wallet_movement_source");
		modelBuilder.HasPostgresEnum<WebhookProvider>(Schema, "webhook_provider");
		modelBuilder.HasPostgresEnum<WebhookProcessingStatus>(Schema, "webhook_processing_status");
		modelBuilder.HasPostgresEnum<DueReminderKind>(Schema, "due_reminder_kind");
		modelBuilder.HasPostgresEnum<DueReminderStatus>(Schema, "due_reminder_status");
		modelBuilder.HasPostgresEnum<OnlineMethod>(Schema, "online_method");
		modelBuilder.HasPostgresEnum<ChargeRouting>(Schema, "charge_routing");
		modelBuilder.HasPostgresEnum<PaymentRequestPurpose>(Schema, "payment_request_purpose");
		modelBuilder.HasPostgresEnum<CommissionChannel>(Schema, "commission_channel");

		modelBuilder.ApplyConfigurationsFromAssembly(typeof(DbContext).Assembly);

		ModuleDbContextConventions.ApplySoftDeleteQueryFilter(modelBuilder);
	}
}
