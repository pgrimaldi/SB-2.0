using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OnlineContactKeys : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "online_contact_email",
                schema: "booking",
                table: "reservations",
                type: "character varying(180)",
                maxLength: 180,
                nullable: true,
                comment: "Prenotazioni online: email scritta da chi prenota, minuscola e senza alias +qualcosa; conta le prenotazioni dello stesso cliente per il limite giornaliero.");

            migrationBuilder.AddColumn<string>(
                name: "online_contact_phone",
                schema: "booking",
                table: "reservations",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Prenotazioni online: telefono scritto da chi prenota, solo cifre senza prefisso; conta le prenotazioni dello stesso cliente per il limite giornaliero.");

            migrationBuilder.CreateIndex(
                name: "ix_booking_reservations_online_email",
                schema: "booking",
                table: "reservations",
                columns: new[] { "property_id", "online_contact_email" },
                filter: "online_contact_email IS NOT NULL AND deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_booking_reservations_online_phone",
                schema: "booking",
                table: "reservations",
                columns: new[] { "property_id", "online_contact_phone" },
                filter: "online_contact_phone IS NOT NULL AND deleted_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_booking_reservations_online_email",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropIndex(
                name: "ix_booking_reservations_online_phone",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "online_contact_email",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "online_contact_phone",
                schema: "booking",
                table: "reservations");
        }
    }
}
