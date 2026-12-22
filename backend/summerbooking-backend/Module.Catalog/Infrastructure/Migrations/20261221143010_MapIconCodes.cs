using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class MapIconCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "code",
                schema: "catalog",
                table: "map_icons",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Nome fisso con cui il gestionale sceglie sfondo e icone; NULL = voce senza nome, scelta solo per id.");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_map_icons_code",
                schema: "catalog",
                table: "map_icons",
                column: "code",
                unique: true,
                filter: "code IS NOT NULL AND deleted_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_catalog_map_icons_code",
                schema: "catalog",
                table: "map_icons");

            migrationBuilder.DropColumn(
                name: "code",
                schema: "catalog",
                table: "map_icons");
        }
    }
}
