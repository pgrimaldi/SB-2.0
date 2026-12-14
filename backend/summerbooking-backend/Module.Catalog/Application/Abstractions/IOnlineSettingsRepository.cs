using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Application.Abstractions;

public interface IOnlineSettingsRepository
{
	/// <summary>Impostazioni con periodi, postazioni e limiti di soggiorno.</summary>
	Task<OnlineBookingSettings?> FindAsync(long propertyId, CancellationToken ct = default);
	void Add(OnlineBookingSettings settings);

	Task<ServiceBookingSettings?> FindServiceSettingsAsync(long propertyId, CancellationToken ct = default);
	void AddServiceSettings(ServiceBookingSettings settings);

	Task<bool> IsOnlineSalesSuspendedAsync(long propertyId, CancellationToken ct = default);

	/// <summary>Slug della scheda pubblica dello stabilimento: la prima, come la legge la scheda, se per errore ce n'è più d'una.</summary>
	Task<string?> FindSlugAsync(long propertyId, CancellationToken ct = default);

	Task<IReadOnlyDictionary<Guid, long>> FindSpotIdsAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyList<Guid>> FindSpotPublicIdsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default);

	Task<List<MapLegendItem>> ListLegendAsync(long propertyId, CancellationToken ct = default);
	void AddLegend(IEnumerable<MapLegendItem> items);
	void RemoveLegend(IEnumerable<MapLegendItem> items);

	/// <summary>Blocca la riga dello stabilimento fino alla fine della transazione: i salvataggi del pannello passano uno alla volta.</summary>
	Task LockPropertyAsync(long propertyId, CancellationToken ct = default);

	/// <summary>
	/// Rimanda al commit i vincoli di non sovrapposizione di periodi e limiti: conta lo stato finale (per esempio due
	/// limiti che si scambiano le date), non quello fra un comando e l'altro.
	/// </summary>
	Task DeferOverlapConstraintsAsync(CancellationToken ct = default);
}
