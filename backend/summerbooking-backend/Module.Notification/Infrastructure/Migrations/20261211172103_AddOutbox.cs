using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Notification.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddOutbox : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "outbox_messages",
                schema: "notification",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, comment: "Id dell'evento (EventId)."),
                    event_type = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false, comment: "Nome completo del tipo dell'evento."),
                    payload = table.Column<string>(type: "jsonb", nullable: false, comment: "Evento serializzato."),
                    occurred_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, comment: "Istante dell'evento."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, comment: "Istante di scrittura nell'outbox."),
                    next_attempt_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, comment: "Da quando il dispatcher puo' consegnarlo."),
                    attempts = table.Column<int>(type: "integer", nullable: false, defaultValueSql: "0", comment: "Tentativi di consegna falliti."),
                    delivered_handlers = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'::text[]", comment: "Gestori che lo hanno gia' ricevuto."),
                    last_error = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true, comment: "Ultimo errore di consegna."),
                    processed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Consegnato a tutti i gestori."),
                    failed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Tentativi esauriti: non si riprova piu'.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_notification_outbox_messages", x => x.id);
                },
                comment: "Eventi verso gli altri moduli in attesa di consegna, salvati nella stessa transazione dell'azione che li genera.");

            migrationBuilder.CreateIndex(
                name: "ix_notification_outbox_messages_due",
                schema: "notification",
                table: "outbox_messages",
                column: "next_attempt_at",
                filter: "processed_at IS NULL AND failed_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_notification_outbox_messages_processed",
                schema: "notification",
                table: "outbox_messages",
                column: "processed_at",
                filter: "processed_at IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "outbox_messages",
                schema: "notification");
        }
    }
}
