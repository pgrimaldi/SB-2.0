using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ReservationMoves : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "reservation_moves",
                schema: "booking",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    public_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "Id dello spostamento nelle API."),
                    reservation_id = table.Column<long>(type: "bigint", nullable: false, comment: "Prenotazione spostata."),
                    property_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.properties, copiato — nessuna FK cross-schema; discriminatore tenant."),
                    from_date = table.Column<DateOnly>(type: "date", nullable: false, comment: "Primo giorno spostato."),
                    to_date = table.Column<DateOnly>(type: "date", nullable: false, comment: "Ultimo giorno spostato."),
                    from_spot_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.map_spots della postazione di partenza, copiato — nessuna FK cross-schema."),
                    from_spot_label = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true, comment: "Nome della postazione di partenza al momento dello spostamento."),
                    from_sector_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true, comment: "Nome del settore di partenza al momento dello spostamento."),
                    to_spot_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.map_spots della postazione di arrivo, copiato — nessuna FK cross-schema."),
                    to_spot_label = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true, comment: "Nome della postazione di arrivo al momento dello spostamento."),
                    to_sector_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true, comment: "Nome del settore di arrivo al momento dello spostamento."),
                    moved_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, comment: "Quando è stato fatto lo spostamento."),
                    moved_by_user_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "public_id di identity.access_users, copiato dal token — chi ha spostato."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_booking_reservation_moves", x => x.id);
                    table.CheckConstraint("ck_booking_reservation_moves_dates", "to_date >= from_date");
                    table.ForeignKey(
                        name: "fk_booking_reservation_moves_reservation",
                        column: x => x.reservation_id,
                        principalSchema: "booking",
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "Spostamenti fatti con «Sposta»: giorni spostati, postazione di partenza e di arrivo con i nomi del momento. Storico: non cambia con la prenotazione.");

            migrationBuilder.CreateIndex(
                name: "ix_booking_reservation_moves_reservation_moved_at",
                schema: "booking",
                table: "reservation_moves",
                columns: new[] { "reservation_id", "moved_at" });

            migrationBuilder.CreateIndex(
                name: "uq_booking_reservation_moves_public_id",
                schema: "booking",
                table: "reservation_moves",
                column: "public_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "reservation_moves",
                schema: "booking");
        }
    }
}
