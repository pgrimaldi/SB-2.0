using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class GroupPaymentLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "group_name_snapshot",
                schema: "payment",
                table: "request_links",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true,
                comment: "Nome del gruppo di prenotazioni, copiato da Booking.");

            migrationBuilder.AddColumn<Guid>(
                name: "group_public_id",
                schema: "payment",
                table: "request_links",
                type: "uuid",
                nullable: true,
                comment: "public_id di booking.booking_groups, copiato — nessuna FK cross-schema; valorizzato solo per il link di un gruppo di prenotazioni.");

            migrationBuilder.CreateTable(
                name: "request_link_allocations",
                schema: "payment",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    link_id = table.Column<long>(type: "bigint", nullable: false, comment: "Link di pagamento di gruppo a cui la quota appartiene."),
                    reservation_public_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di booking.booking_reservations, copiato — nessuna FK cross-schema; prenotazione che riceve la quota."),
                    amount = table.Column<decimal>(type: "numeric(12,2)", nullable: false, comment: "Parte dell'importo del link che va alla prenotazione."),
                    booking_number_snapshot = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true, comment: "Numero della prenotazione, copiato da Booking."),
                    spot_labels_snapshot = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true, comment: "Postazioni della prenotazione, copiate da Booking."),
                    customer_public_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "public_id del cliente a cui va l'incasso (chi paga, se indicato, altrimenti il cliente della prenotazione), copiato — nessuna FK."),
                    customer_name_snapshot = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true, comment: "Nome del cliente della prenotazione, copiato da Booking."),
                    stay_from = table.Column<DateOnly>(type: "date", nullable: true, comment: "Primo giorno della prenotazione."),
                    stay_to = table.Column<DateOnly>(type: "date", nullable: true, comment: "Ultimo giorno della prenotazione."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payment_request_link_allocations", x => x.id);
                    table.CheckConstraint("ck_payment_request_link_allocations_amount", "amount > 0");
                    table.ForeignKey(
                        name: "fk_request_link_allocations_request_links_link_id",
                        column: x => x.link_id,
                        principalSchema: "payment",
                        principalTable: "request_links",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "Quota di una prenotazione in un link di pagamento di gruppo: a pagamento riuscito ogni prenotazione riceve il suo incasso.");

            migrationBuilder.CreateIndex(
                name: "ix_payment_request_link_allocations_reservation",
                schema: "payment",
                table: "request_link_allocations",
                column: "reservation_public_id");

            migrationBuilder.CreateIndex(
                name: "uq_payment_request_link_allocations_link_reservation",
                schema: "payment",
                table: "request_link_allocations",
                columns: new[] { "link_id", "reservation_public_id" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "request_link_allocations",
                schema: "payment");

            migrationBuilder.DropColumn(
                name: "group_name_snapshot",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "group_public_id",
                schema: "payment",
                table: "request_links");
        }
    }
}
