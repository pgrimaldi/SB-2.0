using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Localization;

namespace Module.Catalog.Application.Abstractions;

/// <summary>Pagina di una tabella di Impostazioni › Servizi, con il nome nella lingua richiesta.</summary>
public sealed record NamedPageFilter(
	long PropertyId, AppLanguage Language, string? Search, string SortField, bool Descending, int Page, int PageSize);

/// <summary>Riga di una tabella di Impostazioni › Servizi: nome nella lingua richiesta, categoria (solo bar) e prezzo.</summary>
public sealed record ServicePanelRow(Guid PublicId, string Name, BarCategory? Category, decimal Price);

/// <summary>Icona del catalogo vista da chi la usa; IsSelectable = attiva e non eliminata.</summary>
public sealed record ServiceIconRef(int Id, ServiceSaleKind Type, string Name, string? Code, bool IsSelectable);

public sealed record ServiceFilter(long PropertyId, ServiceSaleKind? Kind, string? Search, string? SortBy, bool Descending);

public interface IServiceCatalogRepository
{
	Task<(IReadOnlyList<ServiceSaleItem> Items, int Total)> ListAsync(ServiceFilter filter, int page, int pageSize, CancellationToken ct = default);
	Task<IReadOnlyList<ServiceSaleItem>> ListAllAsync(long propertyId, CancellationToken ct = default);

	/// <summary>Servizi con opzioni di prenotazione, disponibilità orarie e durate (per Booking).</summary>
	Task<IReadOnlyList<ServiceSaleItem>> ListWithAvailabilityAsync(long propertyId, CancellationToken ct = default);
	/// <summary>Servizio con varianti, traduzioni, opzioni, prezzi per periodo, file/settori e fasce.</summary>
	Task<ServiceSaleItem?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task<IReadOnlyList<ServiceSaleItem>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyDictionary<Guid, long>> FindIdsAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyDictionary<long, Guid>> FindPublicIdsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default);
	void Add(ServiceSaleItem item);
	void Remove(ServiceSaleItem item);

	Task<int?> FindIconIdAsync(Guid publicId, CancellationToken ct = default);
	Task<IReadOnlyDictionary<int, (Guid PublicId, long? AssetId)>> FindIconsAsync(IReadOnlyCollection<int> ids, CancellationToken ct = default);

	Task<IReadOnlyList<AutomaticPrice>> ListAutomaticAsync(long propertyId, CancellationToken ct = default);
	Task<AutomaticPrice?> FindAutomaticAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	/// <summary>Prezzi automatici che citano il servizio fra quelli a cui si applicano.</summary>
	Task<IReadOnlyList<AutomaticPrice>> ListAutomaticForServiceAsync(long saleItemId, CancellationToken ct = default);
	void AddAutomatic(AutomaticPrice price);
	void RemoveAutomatic(AutomaticPrice price);

	Task<IReadOnlyList<TableService>> ListTablesAsync(long propertyId, CancellationToken ct = default);
	Task<TableService?> FindTableAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	void AddTable(TableService service);
	void RemoveTable(TableService service);

	Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> ListServicePageAsync(NamedPageFilter filter, ServiceSaleKind kind, CancellationToken ct = default);
	Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> ListAutomaticPageAsync(NamedPageFilter filter, CancellationToken ct = default);
	Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> ListTablePageAsync(NamedPageFilter filter, CancellationToken ct = default);

	/// <summary>Servizi dello stabilimento con il nome nella lingua richiesta, in ordine naturale di nome.</summary>
	Task<IReadOnlyList<(Guid PublicId, ServiceSaleKind Kind, string Name)>> ListServiceNamesAsync(long propertyId, AppLanguage language, CancellationToken ct = default);

	/// <summary>Nomi già usati per lingua: quelli principali nella loro lingua e quelli tradotti.</summary>
	Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListServiceNamesByLanguageAsync(long propertyId, ServiceSaleKind kind, CancellationToken ct = default);
	Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListAutomaticNamesByLanguageAsync(long propertyId, CancellationToken ct = default);
	Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListTableNamesByLanguageAsync(long propertyId, CancellationToken ct = default);

	/// <summary>Servizi con tutti i figli, come FindAsync.</summary>
	Task<IReadOnlyList<ServiceSaleItem>> FindManyWithChildrenAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyList<AutomaticPrice>> FindAutomaticManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyList<TableService>> FindTablesManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);

	/// <summary>Bloccano la riga fino alla fine della transazione.</summary>
	Task LockServiceAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task LockAutomaticAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task LockTableAsync(long propertyId, Guid publicId, CancellationToken ct = default);

	/// <summary>Icone con questi id, anche quelle spente o eliminate.</summary>
	Task<IReadOnlyDictionary<int, ServiceIconRef>> FindIconRefsAsync(IReadOnlyCollection<int> ids, CancellationToken ct = default);
	/// <summary>Icona selezionabile con questo codice, fra quelle dei tipi indicati.</summary>
	Task<int?> FindIconIdByCodeAsync(IReadOnlyCollection<ServiceSaleKind> types, string code, CancellationToken ct = default);

	/// <summary>Id pubblico e tipo dei servizi con questi id interni.</summary>
	Task<IReadOnlyDictionary<long, (Guid PublicId, ServiceSaleKind Kind)>> FindServiceRefsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default);
}
