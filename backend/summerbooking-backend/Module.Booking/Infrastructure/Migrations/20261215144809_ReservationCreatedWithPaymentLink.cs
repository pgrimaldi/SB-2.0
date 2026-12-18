using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ReservationCreatedWithPaymentLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "created_with_payment_link",
                schema: "booking",
                table: "reservations",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Fatta dal gestionale e mandata al cliente con un link di pagamento nato con lei (filtro «Online» della pagina Prenotazioni). Resta anche se il link scade o si annulla.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "created_with_payment_link",
                schema: "booking",
                table: "reservations");
        }
    }
}
