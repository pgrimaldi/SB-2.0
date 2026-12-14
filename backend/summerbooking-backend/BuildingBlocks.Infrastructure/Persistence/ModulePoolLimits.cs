using System.Collections.Concurrent;

namespace BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// Tetti effettivi dei pool dei moduli, raccolti mentre i moduli si registrano: l'host li scrive nel log
/// all'avvio con la somma, cosi' si confronta subito con il <c>max_connections</c> del database.
/// </summary>
public static class ModulePoolLimits
{
	/// <summary>Chiave del budget di connessioni dell'istanza: se la somma dei tetti lo supera, l'avvio lo segnala.</summary>
	public const string BudgetKey = "Database:PoolBudget";

	private static readonly ConcurrentDictionary<string, int> Limits = new(StringComparer.Ordinal);

	internal static void Record(string schema, int maxPoolSize) => Limits[schema] = maxPoolSize;

	/// <summary>Tetto per schema, in ordine alfabetico.</summary>
	public static IReadOnlyList<KeyValuePair<string, int>> Snapshot()
		=> Limits.OrderBy(x => x.Key, StringComparer.Ordinal).ToList();

	/// <summary>Somma dei tetti: il numero massimo di connessioni che l'istanza puo' aprire.</summary>
	public static int Total => Limits.Values.Sum();
}
