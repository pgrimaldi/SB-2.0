using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InventorySettingsPage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // xmin e' una colonna di sistema: il token di concorrenza la legge, non va creata.
            migrationBuilder.Sql("CREATE COLLATION IF NOT EXISTS public.natural_sort (provider = icu, locale = 'und-u-kn-true', deterministic = true);");

            // L'avviso di soglia ha senso solo con una soglia maggiore di 0.
            migrationBuilder.Sql("UPDATE catalog.inventory_items SET low_stock_alert_enabled = false WHERE low_stock_alert_enabled AND COALESCE(low_stock_threshold, 0) = 0;");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_inventory_items_low_stock_threshold",
                schema: "catalog",
                table: "inventory_items",
                sql: "low_stock_threshold IS NULL OR (low_stock_threshold >= 0 AND low_stock_threshold <= total_quantity)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_inventory_items_low_stock_threshold",
                schema: "catalog",
                table: "inventory_items");
        }
    }
}
