using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Module.Booking.Domain.Entities;
using Module.Identity;

namespace Boot.IntegrationTests.Database;

/// <summary>
/// L'API avviata in memoria su un PostgreSQL vero: <c>SB_TEST_DB</c> se impostata, altrimenti il database di sviluppo.
/// Rispetto a <see cref="BootFactory"/>:
/// <list type="bullet">
///   <item>la connessione si imposta prima che i moduli costruiscano le loro data source;</item>
///   <item>il controllo del token contro l'account di Identity è sostituito: i test firmano token propri per uno
///   stabilimento di prova, senza creare utenti;</item>
///   <item>il limite dei form pubblici è alzato, perché ogni scenario registra il suo stabilimento;</item>
///   <item>i salvataggi dei consumi di Booking passano da un cancello che i test di concorrenza possono chiudere.</item>
/// </list>
/// </summary>
public sealed class DatabaseBootFactory : WebApplicationFactory<Program>
{
	public static readonly string ConnectionString =
		Environment.GetEnvironmentVariable("SB_TEST_DB")
		?? "Host=localhost;Port=5432;Database=summer_booking_dev;Username=postgres;Password=postgres";

	public ConsumptionGate Gate { get; } = new();

	protected override void ConfigureWebHost(IWebHostBuilder builder)
	{
		builder.UseEnvironment(Environments.Development);
		builder.UseSetting("ConnectionStrings:SummerBooking", ConnectionString);
		builder.UseSetting("Security:PublicForms:PermitPer10Minutes", "1000");
		builder.ConfigureServices(services =>
		{
			foreach (var hosted in services.Where(d => d.ServiceType == typeof(IHostedService)).ToList())
				services.Remove(hosted);

			services.RemoveAll<IAccessTokenValidator>();
			services.AddScoped<IAccessTokenValidator, AcceptAllTokens>();

			services.ConfigureDbContext<Module.Booking.Infrastructure.DbContext>(o => o.AddInterceptors(new ConsumptionGateInterceptor(Gate)));
		});
	}

	/// <summary>Il token è firmato con le chiavi di sviluppo dal test stesso: basta la firma.</summary>
	private sealed class AcceptAllTokens : IAccessTokenValidator
	{
		public Task<bool> IsValidAsync(Guid userId, string? role, Guid? propertyId, DateTimeOffset issuedAt, CancellationToken ct = default)
			=> Task.FromResult(true);

		public Task<bool> IsImpersonatorValidAsync(Guid impersonatorUserId, DateTimeOffset issuedAt, CancellationToken ct = default)
			=> Task.FromResult(true);
	}
}

/// <summary>
/// Punto d'incontro delle richieste concorrenti: quando è aperto per N richieste, ogni salvataggio che scrive consumi
/// aspetta che ci siano arrivate tutte, poi partono insieme. Così tutte hanno già superato il controllo di disponibilità
/// dell'applicazione e a decidere è per forza il vincolo del database, senza dipendere dai tempi.
/// </summary>
public sealed class ConsumptionGate
{
	private static readonly TimeSpan MaxWait = TimeSpan.FromSeconds(20);

	private readonly Lock _lock = new();
	private int _expected;
	private int _arrived;
	private TaskCompletionSource _all = new(TaskCreationOptions.RunContinuationsAsynchronously);

	/// <summary>Richieste arrivate al salvataggio dei consumi da quando il cancello è stato aperto.</summary>
	public int Arrived
	{
		get
		{
			lock (_lock)
				return _arrived;
		}
	}

	public void Expect(int requests)
	{
		lock (_lock)
		{
			_expected = requests;
			_arrived = 0;
			_all = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
		}
	}

	public void Release()
	{
		lock (_lock)
		{
			_expected = 0;
			_all.TrySetResult();
		}
	}

	internal async Task ArriveAsync(CancellationToken ct)
	{
		Task wait;
		lock (_lock)
		{
			if (_expected == 0)
				return;
			_arrived++;
			if (_arrived >= _expected)
				_all.TrySetResult();
			wait = _all.Task;
		}
		try
		{
			await wait.WaitAsync(MaxWait, ct);
		}
		catch (TimeoutException)
		{
			// una richiesta si è fermata prima (errore di validazione o conflitto già visto dall'applicazione):
			// si prosegue e il test lo segnala contando gli arrivi
		}
	}
}

internal sealed class ConsumptionGateInterceptor : SaveChangesInterceptor
{
	private readonly ConsumptionGate _gate;

	public ConsumptionGateInterceptor(ConsumptionGate gate) => _gate = gate;

	public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
		DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
	{
		if (eventData.Context?.ChangeTracker.Entries<ResourceConsumption>().Any(e => e.State == EntityState.Added) == true)
			await _gate.ArriveAsync(cancellationToken);
		return result;
	}
}
