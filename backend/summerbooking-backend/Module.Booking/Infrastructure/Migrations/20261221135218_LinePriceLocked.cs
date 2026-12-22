using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LinePriceLocked : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "is_price_locked",
                schema: "booking",
                table: "lines",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Prezzo già concordato (righe venute dal vecchio gestionale): finché la riga resta uguale (postazione, date, fascia, posti, pacchetto, convenzioni e aggiuntivi) tiene line_price e gli importi dei suoi aggiuntivi; cambiandola vale il listino e il blocco si toglie.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "is_price_locked",
                schema: "booking",
                table: "lines");
        }
    }
}
