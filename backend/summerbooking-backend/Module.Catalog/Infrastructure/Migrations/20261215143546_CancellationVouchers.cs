using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class CancellationVouchers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "issued_for_reservation_public_id",
                schema: "catalog",
                table: "pricing_discounts",
                type: "uuid",
                nullable: true,
                comment: "Voucher dato al posto del rimborso: public_id della prenotazione eliminata (booking.reservations), copiato — nessuna FK cross-schema. NULL = codice creato dal gestore.");

            migrationBuilder.CreateIndex(
                name: "ix_catalog_pricing_discounts_issued_for_reservation",
                schema: "catalog",
                table: "pricing_discounts",
                columns: new[] { "property_id", "issued_for_reservation_public_id" },
                filter: "issued_for_reservation_public_id IS NOT NULL AND deleted_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_catalog_pricing_discounts_issued_for_reservation",
                schema: "catalog",
                table: "pricing_discounts");

            migrationBuilder.DropColumn(
                name: "issued_for_reservation_public_id",
                schema: "catalog",
                table: "pricing_discounts");
        }
    }
}
