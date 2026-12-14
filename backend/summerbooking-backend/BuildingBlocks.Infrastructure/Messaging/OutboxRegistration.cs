using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Shared.Contracts.Events;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>Registrazione dell'outbox: una volta nell'host, una riga per modulo.</summary>
public static class OutboxRegistration
{
	/// <summary>
	/// Publisher con outbox e dispatcher. Nell'host web; un host che non deve consegnare gli eventi in coda (uno
	/// strumento a riga di comando) passa <paramref name="runDispatcher"/> a false.
	/// </summary>
	public static IServiceCollection AddOutboxMessaging(this IServiceCollection services, IConfiguration configuration, bool runDispatcher = true)
	{
		services.Configure<OutboxOptions>(configuration.GetSection(OutboxOptions.Section));
		services.AddSingleton<OutboxSignal>();
		services.AddScoped<OutboxDelivery>();
		services.AddScoped<IIntegrationEventPublisher, OutboxPublisher>();
		if (runDispatcher)
			services.AddHostedService<OutboxDispatcher>();
		return services;
	}

	/// <summary>
	/// L'outbox del modulo, nello schema <paramref name="schema"/> del suo contesto. Il DbContext deve chiamare
	/// <see cref="OutboxModel.AddOutbox"/> in <c>OnModelCreating</c>.
	/// </summary>
	public static IServiceCollection AddModuleOutbox<TContext>(this IServiceCollection services, string schema)
		where TContext : DbContext
	{
		services.AddScoped<IOutboxStore>(sp => new OutboxStore<TContext>(schema, sp.GetRequiredService<TContext>));
		return services;
	}
}
