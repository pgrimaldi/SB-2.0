using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// Esecuzione singola di un job quando l'host gira su piu' istanze: prima di lavorare il job prende un advisory
/// lock di PostgreSQL con il proprio nome; se lo tiene gia' un'altra istanza, salta il giro.
/// </summary>
/// <remarks>
/// Il lock e' di sessione: resta finche' la connessione e' aperta e si libera da solo se il processo cade, quindi
/// un job interrotto non blocca le esecuzioni successive. Vale per tutto il database, non per lo schema: il nome
/// del job deve essere unico fra i moduli (convenzione <c>modulo.job</c>).
/// </remarks>
public static class JobLock
{
	/// <summary>
	/// Prova a prendere il lock del job con il <typeparamref name="TContext"/> di un nuovo scope, tenuto aperto
	/// finche' il risultato non viene rilasciato. Restituisce <c>null</c> se il lock e' di un'altra istanza.
	/// </summary>
	public static async Task<IAsyncDisposable?> TryAcquireAsync<TContext>(IServiceScopeFactory scopes, string jobName, CancellationToken ct)
		where TContext : DbContext
	{
		var scope = scopes.CreateAsyncScope();
		try
		{
			var handle = await TryAcquireCoreAsync(scope.ServiceProvider.GetRequiredService<TContext>(), jobName, scope, ct);
			if (handle is not null)
				return handle;
		}
		catch
		{
			await scope.DisposeAsync();
			throw;
		}

		await scope.DisposeAsync();
		return null;
	}

	/// <summary>
	/// Come sopra, su un contesto dello scope del chiamante: la connessione resta aperta finche' il risultato non viene
	/// rilasciato, e il contesto non va usato per altro nel frattempo.
	/// </summary>
	public static Task<IAsyncDisposable?> TryAcquireAsync(DbContext db, string jobName, CancellationToken ct)
		=> TryAcquireCoreAsync(db, jobName, null, ct);

	private static async Task<IAsyncDisposable?> TryAcquireCoreAsync(DbContext db, string jobName, AsyncServiceScope? scope, CancellationToken ct)
	{
		await db.Database.OpenConnectionAsync(ct);
		var acquired = await db.Database
			.SqlQuery<bool>($"SELECT pg_try_advisory_lock(hashtextextended({jobName}, 0)) AS \"Value\"")
			.SingleAsync(ct);
		if (acquired)
			return new Handle(scope, db, jobName);

		await db.Database.CloseConnectionAsync();
		return null;
	}

	private sealed class Handle : IAsyncDisposable
	{
		private readonly AsyncServiceScope? _scope;
		private readonly DbContext _db;
		private readonly string _jobName;

		public Handle(AsyncServiceScope? scope, DbContext db, string jobName)
		{
			_scope = scope;
			_db = db;
			_jobName = jobName;
		}

		public async ValueTask DisposeAsync()
		{
			try
			{
				// Se la connessione e' gia' caduta il lock e' gia' libero: l'errore qui non conta.
				await _db.Database.ExecuteSqlAsync($"SELECT pg_advisory_unlock(hashtextextended({_jobName}, 0))");
			}
			catch (Exception)
			{
			}
			finally
			{
				await _db.Database.CloseConnectionAsync();
				if (_scope is { } scope)
					await scope.DisposeAsync();
			}
		}
	}
}
