using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LedgerReversalsAndRefundKeys : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterTable(
                name: "ledger_entries",
                schema: "payment",
                comment: "Movimento di incasso/acconto/spesa/rimborso/rettifica relativo a una prenotazione; append-only: un annullo è un movimento di storno.",
                oldComment: "Movimento di incasso/acconto/spesa/rimborso/rettifica relativo a una prenotazione; append-only.");

            migrationBuilder.AddColumn<string>(
                name: "idempotency_key",
                schema: "payment",
                table: "ledger_entries",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true,
                comment: "Chiave dei movimenti che la stessa operazione non deve creare due volte (rimborsi di richieste contemporanee); unica nello stabilimento.");

            migrationBuilder.AddColumn<long>(
                name: "reversed_entry_id",
                schema: "payment",
                table: "ledger_entries",
                type: "bigint",
                nullable: true,
                comment: "Storno: id del movimento annullato da questa riga; il movimento annullato resta invariato. Al massimo uno storno per movimento.");

            migrationBuilder.CreateIndex(
                name: "uq_payment_ledger_entries_idempotency_key",
                schema: "payment",
                table: "ledger_entries",
                columns: new[] { "property_id", "idempotency_key" },
                unique: true,
                filter: "idempotency_key IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "uq_payment_ledger_entries_reversed_entry",
                schema: "payment",
                table: "ledger_entries",
                column: "reversed_entry_id",
                unique: true,
                filter: "reversed_entry_id IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "fk_payment_ledger_entries_reversed_entry",
                schema: "payment",
                table: "ledger_entries",
                column: "reversed_entry_id",
                principalSchema: "payment",
                principalTable: "ledger_entries",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_payment_ledger_entries_reversed_entry",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropIndex(
                name: "uq_payment_ledger_entries_idempotency_key",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropIndex(
                name: "uq_payment_ledger_entries_reversed_entry",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "idempotency_key",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "reversed_entry_id",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.AlterTable(
                name: "ledger_entries",
                schema: "payment",
                comment: "Movimento di incasso/acconto/spesa/rimborso/rettifica relativo a una prenotazione; append-only.",
                oldComment: "Movimento di incasso/acconto/spesa/rimborso/rettifica relativo a una prenotazione; append-only: un annullo è un movimento di storno.");
        }
    }
}
