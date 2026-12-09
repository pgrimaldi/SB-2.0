namespace BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// Ordine naturale dei nomi ("Gazebo 2" prima di "Gazebo 10", maiuscole e accenti accanto alle lettere semplici):
/// collation ICU con i numeri confrontati come numeri. Si usa solo nell'ORDER BY, mai sulla colonna, così indici,
/// ILIKE e indici unici su lower(name) restano come sono. Nelle query:
/// <c>OrderBy(x => EF.Functions.Collate(x.Name, NaturalSort.Collation))</c>.
/// </summary>
public static class NaturalSort
{
	/// <summary>Nome della collation; è del database, quindi la vedono tutti gli schemi.</summary>
	public const string Collation = "natural_sort";

	/// <summary>DDL idempotente, da eseguire nella migration del primo modulo che la usa.</summary>
	public const string CreateCollationSql =
		"CREATE COLLATION IF NOT EXISTS public.natural_sort (provider = icu, locale = 'und-u-kn-true', deterministic = true);";
}
