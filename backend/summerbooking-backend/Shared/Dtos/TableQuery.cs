namespace Shared.Dtos;

/// <summary>
/// Richiesta standard delle tabelle del gestionale (<c>POST …-list</c>): pagina, ricerca, filtri e ordinamento nel
/// corpo. <see cref="SortField"/> vuoto = ordinamento predefinito della tabella.
/// </summary>
public sealed record TableQuery(
	int Page, int PageSize, string? Search, IReadOnlyList<TableFilter>? Filters, string? SortField, string? SortDirection)
{
	/// <summary>Righe per pagina ammesse.</summary>
	public static readonly int[] PageSizes = [10, 20, 50, 100];

	public const int SearchMaxLength = 100;

	public bool Descending => SortDirection == TableSortDirections.Descending;

	/// <summary>Testo da cercare senza spazi ai lati; null se vuoto.</summary>
	public string? SearchText => string.IsNullOrWhiteSpace(Search) ? null : Search.Trim();

	/// <summary>Valori del filtro sul campo indicato; vuoto se il filtro non c'è.</summary>
	public IReadOnlyList<string> FilterValues(string field)
		=> Filters?.FirstOrDefault(f => f.Field == field)?.Value ?? [];
}

/// <summary>Un filtro della tabella: campo e valori ammessi (OR fra i valori).</summary>
public sealed record TableFilter(string Field, IReadOnlyList<string> Value);

/// <summary>Risposta delle tabelle: <see cref="Total"/> conta tutte le righe che rispettano ricerca e filtri.</summary>
public sealed record TablePage<T>(int Total, IReadOnlyList<T> Rows);

/// <summary>Valori di <see cref="TableQuery.SortDirection"/>.</summary>
public static class TableSortDirections
{
	public const string Ascending = "ascending";
	public const string Descending = "descending";

	public static readonly string[] All = [Ascending, Descending];
}

/// <summary>Voce delle tendine (<c>POST …-combobox</c>): l'id che si salva e il testo mostrato.</summary>
public sealed record ComboboxItem(Guid Id, string Value);
