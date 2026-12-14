using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AccountPreferencesTwoFactor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "is_two_factor_enabled",
                schema: "identity",
                table: "access_users",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Verifica in due passaggi scelta dall'utente per il suo account; al login vale insieme a quella dello stabilimento (basta una delle due).");

            migrationBuilder.AddColumn<bool>(
                name: "map_date_bar_shown",
                schema: "identity",
                table: "access_users",
                type: "boolean",
                nullable: false,
                defaultValue: true,
                comment: "Preferenza dell'utente: la Mappa mostra la barra delle date.");

            migrationBuilder.AddColumn<bool>(
                name: "map_future_occupation_date_hidden",
                schema: "identity",
                table: "access_users",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Preferenza dell'utente: la Mappa nasconde, sotto una postazione libera, la data da cui sarà occupata.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "is_two_factor_enabled",
                schema: "identity",
                table: "access_users");

            migrationBuilder.DropColumn(
                name: "map_date_bar_shown",
                schema: "identity",
                table: "access_users");

            migrationBuilder.DropColumn(
                name: "map_future_occupation_date_hidden",
                schema: "identity",
                table: "access_users");
        }
    }
}
