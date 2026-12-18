using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OnlineDepositPercent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "deposit_percent",
                schema: "catalog",
                table: "property_online_booking_settings",
                type: "smallint",
                nullable: false,
                defaultValue: (short)50,
                comment: "Percentuale del totale chiesta come acconto online (metodo deposit_half), per postazioni, servizi e tavoli (10-90).");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_property_online_booking_settings_deposit_percent",
                schema: "catalog",
                table: "property_online_booking_settings",
                sql: "deposit_percent BETWEEN 10 AND 90");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_property_online_booking_settings_deposit_percent",
                schema: "catalog",
                table: "property_online_booking_settings");

            migrationBuilder.DropColumn(
                name: "deposit_percent",
                schema: "catalog",
                table: "property_online_booking_settings");
        }
    }
}
