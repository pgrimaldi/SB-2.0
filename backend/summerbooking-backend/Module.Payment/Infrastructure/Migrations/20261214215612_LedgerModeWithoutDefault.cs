using Microsoft.EntityFrameworkCore.Migrations;
using Module.Payment.Domain.Enums;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LedgerModeWithoutDefault : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<PaymentMode>(
                name: "payment_mode",
                schema: "payment",
                table: "ledger_entries",
                type: "payment.payment_mode",
                nullable: true,
                comment: "Modalità con cui è avvenuto il movimento; NULL se il gestore non l'ha indicata o sui movimenti importati non normalizzabili.",
                oldClrType: typeof(PaymentMode),
                oldType: "payment.payment_mode",
                oldNullable: true,
                oldDefaultValueSql: "'other'",
                oldComment: "Modalità con cui è avvenuto il movimento; NULL sui movimenti importati non normalizzabili.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<PaymentMode>(
                name: "payment_mode",
                schema: "payment",
                table: "ledger_entries",
                type: "payment.payment_mode",
                nullable: true,
                defaultValueSql: "'other'",
                comment: "Modalità con cui è avvenuto il movimento; NULL sui movimenti importati non normalizzabili.",
                oldClrType: typeof(PaymentMode),
                oldType: "payment.payment_mode",
                oldNullable: true,
                oldComment: "Modalità con cui è avvenuto il movimento; NULL se il gestore non l'ha indicata o sui movimenti importati non normalizzabili.");
        }
    }
}
