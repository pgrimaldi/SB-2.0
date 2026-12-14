using BuildingBlocks.Infrastructure.Messaging;
using BuildingBlocks.Infrastructure.Persistence;
using BuildingBlocks.Infrastructure.Retention;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Module.FiscalPrint.Domain.Enums;
using Npgsql;
using Shared.Infrastructure;

namespace Module.FiscalPrint.Infrastructure.Infras;

/// <summary>
/// Registrazione DI della persistenza del modulo FiscalPrint, richiamata da Module.AddFiscalPrintModule().
/// Stessa costruzione (data source + enum mapping) della DesignTimeDbContextFactory, ma con
/// AddDbContext (Scoped) per l'uso a runtime dentro Boot.
/// </summary>
public static class ModulePersistenceRegistration
{
	/// <summary>Tetto del pool di connessioni del modulo. Motivo: nessun endpoint esposto oggi.</summary>
	private const int MaxPoolSize = 2;

	public static IServiceCollection AddModuleFiscalPrintPersistence(this IServiceCollection services, IConfiguration configuration)
	{
		services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();

		var dataSourceBuilder = new NpgsqlDataSourceBuilder(ModuleConnectionStrings.Resolve(configuration));

		// Mappatura degli enum nativi PostgreSQL del modulo (dataSourceBuilder.MapEnum<TEnum>("fiscalprint...."))
		// va qui, in coppia con le modelBuilder.HasPostgresEnum<TEnum> di DbContext.OnModelCreating.
		dataSourceBuilder.MapEnum<PrinterModel>("fiscalprint.printer_model");
		dataSourceBuilder.MapEnum<PrinterMode>("fiscalprint.printer_mode");
		dataSourceBuilder.MapEnum<ConnectionKind>("fiscalprint.connection_kind");

		// Tetto del pool di questo modulo, regolabile per ambiente: vedi ModuleConnectionStrings.
		ModuleConnectionStrings.ApplyModulePoolLimit(dataSourceBuilder, configuration, DbContext.Schema, MaxPoolSize);

		var dataSource = dataSourceBuilder.Build();

		services.AddDbContext<DbContext>((_, optionsBuilder) =>
			optionsBuilder.UseNpgsql(dataSource, npgsql => npgsql.MigrationsHistoryTable(ModuleConnectionStrings.MigrationsHistoryTable, DbContext.Schema))
			.UseSnakeCaseNamingConvention());

		// Eventi verso gli altri moduli: outbox nello schema del modulo, salvata con le sue transazioni.
		services.AddModuleOutbox<DbContext>(DbContext.Schema);

		// Job di retention del modulo: applica le policy di privacy_retention_policies che
		// riguardano QUESTO schema, sulla connessione di questo modulo. Chi orchestra risolve
		// IEnumerable<IModuleRetentionJob> e non conosce nessun DbContext.
		services.AddModuleRetention<DbContext>(DbContext.Schema);

		return services;
	}
}
