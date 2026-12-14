namespace BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// Pattern per <c>ILIKE</c> da un testo libero: <c>%</c>, <c>_</c> e <c>\</c> valgono come caratteri.
/// Ogni <c>EF.Functions.ILike</c> con questi pattern passa <see cref="EscapeChar"/> come terzo argomento: a due
/// argomenti il provider Npgsql genera <c>ESCAPE ''</c>, che toglie a <c>\</c> il valore di escape.
/// </summary>
public static class LikePattern
{
	public const string EscapeChar = "\\";

	public static string Contains(string text) => "%" + Escape(text) + "%";

	public static string StartsWith(string text) => Escape(text) + "%";

	private static string Escape(string text) =>
		text.Replace(EscapeChar, EscapeChar + EscapeChar).Replace("%", EscapeChar + "%").Replace("_", EscapeChar + "_");
}
