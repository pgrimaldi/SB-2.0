using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Module.FiscalPrint.Infrastructure.Infras;

namespace Module.FiscalPrint;

/// <summary>
/// Punto di composizione del modulo FiscalPrint: registra i servizi del modulo nel container DI.
/// Invocato dal progetto Boot in fase di avvio: builder.Services.AddFiscalPrintModule();
/// Per ora registra la persistenza (DbContext) e la lettura degli scontrini stampati per Booking; Application/Endpoints
/// arriveranno con l'implementazione di API e BL del modulo.
/// </summary>
public static class Module
{
	public static IServiceCollection AddFiscalPrintModule(this IServiceCollection services, IConfiguration configuration)
	{
		services.AddModuleFiscalPrintPersistence(configuration);
		services.AddScoped<Application.Abstractions.IFiscalPrintReceiptRepository, Infrastructure.Repositories.FiscalPrintReceiptRepository>();
		services.AddScoped<Shared.Contracts.FiscalPrint.IPrintedReceipts, Application.Services.PrintedReceipts>();
		return services;
	}
}
