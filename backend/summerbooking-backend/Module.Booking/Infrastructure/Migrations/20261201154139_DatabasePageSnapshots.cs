using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Module.Booking.Domain.Enums;

#nullable disable

namespace Module.Booking.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class DatabasePageSnapshots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Ordine naturale dei nomi negli elenchi: la collation è del database, la crea il primo modulo che la usa.
            migrationBuilder.Sql("CREATE COLLATION IF NOT EXISTS public.natural_sort (provider = icu, locale = 'und-u-kn-true', deterministic = true);");

            migrationBuilder.AddColumn<string>(
                name: "agreement_name_snapshot",
                schema: "booking",
                table: "reservations",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "Copia del nome della convenzione mostrata (catalog.agreement_partners), aggiornata dagli eventi; NULL se eliminata.");

            migrationBuilder.AddColumn<string>(
                name: "customer_name_snapshot",
                schema: "booking",
                table: "reservations",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                comment: "Copia del nome del cliente (identity.customers), aggiornata dagli eventi: ordina e cerca gli elenchi.");

            migrationBuilder.AddColumn<CancellationReason>(
                name: "pre_trash_cancellation_reason",
                schema: "booking",
                table: "reservations",
                type: "booking.cancellation_reason",
                nullable: true,
                comment: "Motivo dell'annullamento prima del cestino, se era già annullata.");

            migrationBuilder.AddColumn<DateTime>(
                name: "pre_trash_cancelled_at",
                schema: "booking",
                table: "reservations",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Data dell'annullamento prima del cestino, se era già annullata.");

            migrationBuilder.AddColumn<ReservationStatus>(
                name: "pre_trash_status",
                schema: "booking",
                table: "reservations",
                type: "booking.reservation_status",
                nullable: true,
                comment: "Stato prima del cestino, ripristinato da trash/restore; NULL = sconosciuto (torna confermata).");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "agreement_name_snapshot",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "customer_name_snapshot",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "pre_trash_cancellation_reason",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "pre_trash_cancelled_at",
                schema: "booking",
                table: "reservations");

            migrationBuilder.DropColumn(
                name: "pre_trash_status",
                schema: "booking",
                table: "reservations");
        }
    }
}
