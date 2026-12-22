using BuildingBlocks.Infrastructure.Persistence;
using Module.Catalog.Domain;

namespace Module.Catalog.Infrastructure;

/// <summary>
/// Vincoli di Catalog con il loro errore di dominio: quando due salvataggi arrivano insieme e il controllo applicativo
/// non basta, la violazione del vincolo dà lo stesso errore del controllo invece di un 500.
/// </summary>
public static class CatalogConstraintErrors
{
	public static readonly IConstraintErrorMap Map = new ConstraintErrorMap(new Dictionary<string, ConstraintError>
	{
		["uq_catalog_inventory_items_property_name"] = new(409, CatalogErrors.InventoryNameTaken),
		["ck_catalog_inventory_items_low_stock_threshold"] = new(422, CatalogErrors.InventoryThresholdAboveQuantity),
		["uq_catalog_map_sectors_property_name"] = new(409, CatalogErrors.SectorNameTaken),
		["uq_catalog_map_icons_code"] = new(409, CatalogErrors.MapIconCodeTaken),
		// Due primi salvataggi delle opzioni dei servizi con la stessa versione: il secondo trova la riga già creata.
		["uq_catalog_property_service_booking_settings_property"] = new(409, Shared.Contracts.Errors.CommonErrorCodes.VersionConflict),
		["uq_catalog_property_online_booking_settings_property"] = new(409, Shared.Contracts.Errors.CommonErrorCodes.VersionConflict),
		// Due primi salvataggi della mappa con la stessa versione: il secondo trova la mappa già creata.
		["uq_catalog_map_layouts_property"] = new(409, Shared.Contracts.Errors.CommonErrorCodes.VersionConflict),
		["ex_catalog_property_online_stay_limits_no_overlap"] = new(409, CatalogErrors.StayLimitOverlap),
		["uq_catalog_pricing_discounts_property_code"] = new(409, CatalogErrors.DiscountCodeTaken),
		["ck_catalog_pricing_discounts_used_count"] = new(422, CatalogErrors.DiscountMaxUsesBelowUsed),
	});
}
