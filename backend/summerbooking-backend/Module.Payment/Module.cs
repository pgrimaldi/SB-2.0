using BuildingBlocks.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Services;
using Module.Payment.Infrastructure.Infras;
using Module.Payment.Infrastructure.Repositories;
using Shared.Contracts.Booking;
using Shared.Contracts.Events;
using Shared.Contracts.Payment;

namespace Module.Payment;

/// <summary>
/// Punto di composizione del modulo Payment: registra i servizi del modulo nel container DI.
/// Invocato dal progetto Boot in fase di avvio: builder.Services.AddPaymentModule();
/// Incassi delle prenotazioni, «Transazioni», scadenziario, tessere prepagate, impostazioni e pagamenti online con Stripe
/// (collegamento dei conti, pagamenti dal sito e con i link, carta a garanzia, rimborsi, webhook).
/// </summary>
public static class Module
{
	public static IServiceCollection AddPaymentModule(this IServiceCollection services, IConfiguration configuration)
	{
		services.AddModulePaymentPersistence(configuration);

		// Infrastructure
		services.AddScoped<ILedgerRepository, LedgerRepository>();
		services.AddScoped<IConnectedAccountRepository, ConnectedAccountRepository>();
		services.AddScoped<IDueReminderRepository, DueReminderRepository>();
		services.AddScoped<IWalletRepository, WalletRepository>();
		services.AddScoped<IPaymentSettingsRepository, PaymentSettingsRepository>();
		services.AddScoped<IOnlinePaymentRepository, OnlinePaymentRepository>();
		services.AddScoped<IProcessedCommandRepository, ProcessedCommandRepository>();
		services.AddScoped<PaymentIdempotency>();
		services.AddSingleton<IStripeGateway, Infrastructure.ExternalApi.StripeGateway>();
		services.AddSingleton<ITransactionExportWriter, TransactionExportWriter>();
		services.AddSingleton<IConstraintErrorMap>(Infrastructure.PaymentConstraintErrors.Map);
		services.Configure<PaymentJobOptions>(configuration.GetSection(PaymentJobOptions.Section));
		services.Configure<OnlinePaymentOptions>(configuration.GetSection(OnlinePaymentOptions.Section));
		services.Configure<StripeOptions>(configuration.GetSection(StripeOptions.Section));
		services.AddHostedService<ReminderJob>();
		services.AddHostedService<StripeWebhookJob>();
		services.AddHostedService<OnlinePaymentJob>();

		// Application: validatori senza stato, servizi per richiesta.
		foreach (var validator in typeof(Module).Assembly.GetTypes()
			.Where(t => t is { IsClass: true, IsAbstract: false } && typeof(IValidator).IsAssignableFrom(t)))
			services.AddSingleton(validator);

		services.AddScoped<PaymentScope>();
		services.AddScoped<PaymentAudit>();
		services.AddScoped<ReservationPayments>();
		services.AddScoped<IReservationPayments>(sp => sp.GetRequiredService<ReservationPayments>());
		services.AddScoped<TransactionService>();
		services.AddScoped<ReminderService>();
		services.AddScoped<ReminderNotifier>();
		services.AddScoped<PrepaidCardService>();
		services.AddScoped<PaymentSettingsService>();
		services.AddScoped<OnlineSupport>();
		services.AddScoped<OnlineRefunds>();
		services.AddScoped<ChargeOutcomes>();
		services.AddScoped<SavedCardService>();
		services.AddScoped<OnlineCheckoutService>();
		services.AddScoped<IOnlineCardPayments>(sp => sp.GetRequiredService<OnlineCheckoutService>());
		services.AddScoped<PaymentLinkService>();
		services.AddScoped<IGroupPaymentLinks>(sp => sp.GetRequiredService<PaymentLinkService>());
		services.AddScoped<GuaranteeService>();
		services.AddScoped<StripeConnectService>();
		services.AddScoped<StripeWebhookService>();
		services.AddScoped<CommissionReportService>();
		services.AddScoped<OnlinePrepaidCards>();
		services.AddScoped<IOnlinePrepaidCards>(sp => sp.GetRequiredService<OnlinePrepaidCards>());

		// Eventi in ingresso: crediti dello sharing sulla tessera prepagata.
		services.AddScoped<IIntegrationEventHandler<ResaleCreditEarned>, ResaleCreditEarnedHandler>();
		services.AddScoped<IIntegrationEventHandler<ResaleCreditReversed>, ResaleCreditReversedHandler>();
		return services;
	}
}
