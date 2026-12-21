using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PaymentProcessedCommands : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "processed_commands",
                schema: "payment",
                columns: table => new
                {
                    property_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.properties, copiato — nessuna FK cross-schema"),
                    idempotency_key = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false, comment: "Chiave mandata dal client nell'header Idempotency-Key."),
                    method = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false, comment: "Metodo HTTP del comando."),
                    path = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false, comment: "Percorso del comando."),
                    status_code = table.Column<int>(type: "integer", nullable: false, comment: "Stato HTTP della risposta."),
                    response_body = table.Column<string>(type: "jsonb", nullable: true, comment: "Corpo della risposta."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Quando è stato eseguito.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payment_processed_commands", x => new { x.property_id, x.idempotency_key });
                },
                comment: "Comandi già eseguiti con la chiave di idempotenza: chi li rimanda riceve la stessa risposta. Cancellati dopo 7 giorni.");

            migrationBuilder.CreateIndex(
                name: "ix_payment_processed_commands_created",
                schema: "payment",
                table: "processed_commands",
                column: "created_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "processed_commands",
                schema: "payment");
        }
    }
}
