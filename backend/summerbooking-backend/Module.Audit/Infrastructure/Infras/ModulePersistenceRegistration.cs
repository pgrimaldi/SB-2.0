using BuildingBlocks.Infrastructure.Messaging;
using BuildingBlocks.Infrastructure.Persistence;
using BuildingBlocks.Infrastructure.Retention;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Shared.Infrastructure;

namespace Module.Audit.Infrastructure.Infras;

/// <summary>
/// Registrazione DI della persistenza del modulo Audit, richiamata da Module.AddAuditModule().
/// Stessa costruzione (data source + enum mapping) della DesignTimeDbContextFactory, ma con
/// AddDbContext (Scoped) per l'uso a runtime dentro Boot.
/// </summary>
public static class ModulePersistenceRegistration
{
	/// <summary>Tetto del pool di connessioni del modulo. Motivo: una scrittura per ogni azione registrata, via eventi.</summary>
	private const int MaxPoolSize = 5;

	public static IServiceCollection AddModuleAuditPersistence(this IServiceCollection services, IConfiguration configuration)
	{
		services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();

		var dataSourceBuilder = new NpgsqlDataSourceBuilder(ModuleConnectionStrings.Resolve(configuration));
		AuditEnumMappings.Apply(dataSourceBuilder);

		// Tetto del pool di questo modulo, regolabile per ambiente: vedi ModuleConnectionStrings.
		ModuleConnectionStrings.ApplyModulePoolLimit(dataSourceBuilder, configuration, DbContext.Schema, MaxPoolSize);

		var dataSource = dataSourceBuilder.Build();

		services.AddDbContext<DbContext>((_, optionsBuilder) =>
			optionsBuilder.UseNpgsql(dataSource, npgsql => AuditEnumMappings.Apply(npgsql)
				.MigrationsHistoryTable(ModuleConnectionStrings.MigrationsHistoryTable, DbContext.Schema))
			.UseSnakeCaseNamingConvention());

		// Eventi verso gli altri moduli: outbox nello schema del modulo, salvata con le sue transazioni.
		services.AddModuleOutbox<DbContext>(DbContext.Schema);

		// Job di retention del modulo: le tre policy per categoria girano su questo schema.
		services.AddModuleRetention<DbContext>(DbContext.Schema);

		return services;
	}
}
