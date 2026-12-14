using BuildingBlocks.Application.Concurrency;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Utils;

namespace Module.Catalog.Application.Dtos;

/// <summary>Campi ammessi in <c>sortBy</c> della lista del magazzino.</summary>
public static class InventorySortFields
{
	public const string Name = "name";
	public const string TotalQuantity = "totalQuantity";
	public const string LowStockThreshold = "lowStockThreshold";

	public static readonly string[] All = [Name, TotalQuantity, LowStockThreshold];
}

/// <summary>Campi ordinabili della tabella della pagina Magazzino.</summary>
public static class WarehouseSortFields
{
	public const string Name = "name";
	public const string TotalQuantity = "totalQuantity";
	public const string AvailableQuantity = "availableQuantity";
	public const string LowStockThreshold = "lowStockThreshold";

	public static readonly string[] All = [Name, TotalQuantity, AvailableQuantity, LowStockThreshold];
}

/// <param name="Search">Parte del nome dell'articolo.</param>
/// <param name="SortBy">Uno di <see cref="InventorySortFields"/>; default <c>name</c>.</param>
/// <param name="SortDir"><c>asc</c> (default) o <c>desc</c>.</param>
/// <param name="PageSize">10, 20, 25, 50, 100, 200 o 300.</param>
public sealed record InventoryItemListQuery(string? Search = null, string? SortBy = null, string? SortDir = null, int Page = 1, int PageSize = 10);

/// <param name="ArticleCode">Articolo dell'elenco fisso (<c>GET /inventory-articles</c>); null per «Altro».</param>
/// <param name="Name">Nome mostrato; per un articolo dell'elenco il frontend propone l'etichetta tradotta.</param>
/// <param name="LowStockThreshold">Soglia minima, da 0 alla quantità totale; null = nessuna soglia.</param>
/// <param name="LowStockAlertEnabled">Avviso quando la disponibilità del giorno scende sotto la soglia.</param>
public sealed record SaveInventoryItemRequest(
	string? ArticleCode, string Name, int TotalQuantity, int? LowStockThreshold, bool LowStockAlertEnabled);

/// <param name="MapPlaceable">L'articolo si può posizionare sulla mappa.</param>
/// <param name="Version">Da rimandare in <c>If-Match</c> salvando con <c>edit-warehouse-item</c>.</param>
public sealed record InventoryItemDto(
	Guid Id, string? ArticleCode, string Name, int TotalQuantity, int? LowStockThreshold, bool LowStockAlertEnabled, bool MapPlaceable,
	string Version)
{
	public static InventoryItemDto FromEntity(InventoryItem item) => new(
		item.PublicId, item.ArticleCode is { } a ? Codes.Of(a) : null, item.Name, item.TotalQuantity,
		item.LowStockThreshold, item.LowStockAlertEnabled, item.ArticleCode is { } code && InventoryArticles.IsMapPlaceable(code),
		VersionTag.FromRowVersion(item.Version));
}

/// <summary>Riga della tabella di Impostazioni › Magazzino.</summary>
public sealed record InventoryItemRowDto(Guid IdArticle, string Name, int TotalQuantity, int? LowStockThreshold);

/// <summary>Riga della tabella della pagina Magazzino.</summary>
/// <param name="AvailableQuantity">Totale meno i pezzi impegnati oggi; negativo se le prenotazioni ne impegnano più del totale.</param>
public sealed record WarehouseRowDto(
	Guid IdArticle, string Name, int TotalQuantity, int AvailableQuantity, int? LowStockThreshold, bool LowStockAlertEnabled);

/// <summary>Pezzi da aggiungere a un articolo che esiste già.</summary>
/// <param name="LowStockThreshold">Nuova soglia; null = resta quella di prima (e anche l'avviso).</param>
/// <param name="LowStockAlertEnabled">Nuovo stato dell'avviso, solo insieme a una soglia.</param>
public sealed record AddWarehouseItemRequest(Guid? IdArticle, int? TotalQuantity, int? LowStockThreshold, bool? LowStockAlertEnabled);

/// <summary>Articoli da eliminare, tutti o nessuno.</summary>
/// <param name="Force">Elimina anche gli articoli impegnati da prenotazioni future, dopo l'avviso <c>inventory.item_booked</c>.</param>
public sealed record DeleteWarehouseItemsRequest(IReadOnlyList<Guid>? IdItems, bool Force = false);

/// <summary>Articoli da duplicare, tutti o nessuno.</summary>
public sealed record DuplicateWarehouseItemsRequest(IReadOnlyList<Guid>? IdItems);

/// <summary>Voce della tendina degli articoli.</summary>
public sealed record InventoryItemLookupDto(Guid Id, string Name, string? ArticleCode);

/// <summary>Articolo dell'elenco fisso; il frontend traduce il codice.</summary>
/// <param name="IsArea">Sulla mappa è un'area, prenotata a posti con o senza un numero massimo.</param>
public sealed record InventoryArticleDto(string Code, bool MapPlaceable, bool IsArea);
