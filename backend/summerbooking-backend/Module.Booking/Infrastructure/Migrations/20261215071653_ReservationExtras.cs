using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ReservationExtras : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<decimal>(
                name: "total",
                schema: "booking",
                table: "reservations",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0m,
                comment: "Totale dovuto = subtotal + surcharge + discount (o price_override) + extras_total; calcolato dal motore prezzo server-side.",
                oldClrType: typeof(decimal),
                oldType: "numeric(12,2)",
                oldDefaultValue: 0m,
                oldComment: "Totale dovuto = subtotal + surcharge + discount; calcolato dal motore prezzo server-side.");

            migrationBuilder.AddColumn<decimal>(
                name: "extras_total",
                schema: "booking",
                table: "reservations",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0m,
                comment: "Somma degli extra non eliminati (booking.reservation_extras), già compresa in total; si aggiunge anche al prezzo forzato.");

            migrationBuilder.CreateTable(
                name: "reservation_extras",
                schema: "booking",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    public_id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()", comment: "Id pubblico dell'extra nelle API."),
                    reservation_id = table.Column<long>(type: "bigint", nullable: false, comment: "Prenotazione a cui l'extra si aggiunge."),
                    property_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.properties, copiato — nessuna FK cross-schema"),
                    description = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false, comment: "Descrizione dell'extra scritta dal gestore."),
                    amount = table.Column<decimal>(type: "numeric(12,2)", nullable: false, comment: "Importo IVA compresa che si aggiunge al totale della prenotazione."),
                    vat_rate = table.Column<decimal>(type: "numeric(5,2)", nullable: false, comment: "Aliquota IVA % scelta dal gestore (22, 10, 4 o 0)."),
                    extra_date = table.Column<DateOnly>(type: "date", nullable: false, comment: "Giorno dell'extra (ora italiana)."),
                    note = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true, comment: "Nota libera del gestore."),
                    payment_entry_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "Movimento di Payment registrato quando l'extra è stato segnato pagato alla creazione, copiato — nessuna FK cross-schema; NULL = non pagato a parte."),
                    created_by_user_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "public_id di identity.access_users (chi l'ha aggiunto), copiato — nessuna FK cross-schema"),
                    updated_by_user_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "public_id di identity.access_users (chi l'ha modificato per ultimo), copiato — nessuna FK cross-schema"),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga."),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Soft-delete: extra tolto dal gestore, non conta più nel totale.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_booking_reservation_extras", x => x.id);
                    table.CheckConstraint("ck_booking_reservation_extras_amount", "amount > 0");
                    table.CheckConstraint("ck_booking_reservation_extras_vat_rate", "vat_rate IN (22, 10, 4, 0)");
                    table.ForeignKey(
                        name: "fk_booking_reservation_extras_reservation",
                        column: x => x.reservation_id,
                        principalSchema: "booking",
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "Extra di una prenotazione: voci aggiunte dal gestore che aumentano il dovuto, ciascuna con la sua aliquota IVA.");

            migrationBuilder.CreateIndex(
                name: "ix_booking_reservation_extras_reservation",
                schema: "booking",
                table: "reservation_extras",
                column: "reservation_id",
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_booking_reservation_extras_public_id",
                schema: "booking",
                table: "reservation_extras",
                column: "public_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "reservation_extras",
                schema: "booking");

            migrationBuilder.DropColumn(
                name: "extras_total",
                schema: "booking",
                table: "reservations");

            migrationBuilder.AlterColumn<decimal>(
                name: "total",
                schema: "booking",
                table: "reservations",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0m,
                comment: "Totale dovuto = subtotal + surcharge + discount; calcolato dal motore prezzo server-side.",
                oldClrType: typeof(decimal),
                oldType: "numeric(12,2)",
                oldDefaultValue: 0m,
                oldComment: "Totale dovuto = subtotal + surcharge + discount (o price_override) + extras_total; calcolato dal motore prezzo server-side.");
        }
    }
}
