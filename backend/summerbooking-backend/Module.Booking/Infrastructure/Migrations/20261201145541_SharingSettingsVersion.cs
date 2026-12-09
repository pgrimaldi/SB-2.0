using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SharingSettingsVersion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_booking_resale_settings_property",
                schema: "booking",
                table: "resale_settings");

            // xmin diventa il token di concorrenza: è una colonna di sistema, non si crea.

            migrationBuilder.CreateIndex(
                name: "uq_booking_resale_settings_property",
                schema: "booking",
                table: "resale_settings",
                column: "property_id",
                unique: true,
                filter: "deleted_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_booking_resale_settings_property",
                schema: "booking",
                table: "resale_settings");

            migrationBuilder.CreateIndex(
                name: "uq_booking_resale_settings_property",
                schema: "booking",
                table: "resale_settings",
                column: "property_id",
                unique: true);
        }
    }
}
