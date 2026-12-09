using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class MapLayoutPartialUnique : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_catalog_map_layouts_property",
                schema: "catalog",
                table: "map_layouts");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_map_layouts_property",
                schema: "catalog",
                table: "map_layouts",
                column: "property_id",
                unique: true,
                filter: "deleted_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_catalog_map_layouts_property",
                schema: "catalog",
                table: "map_layouts");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_map_layouts_property",
                schema: "catalog",
                table: "map_layouts",
                column: "property_id",
                unique: true);
        }
    }
}
