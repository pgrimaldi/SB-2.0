using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OnlineBookingSettingsPage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_catalog_property_service_booking_settings_property",
                schema: "catalog",
                table: "property_service_booking_settings");

            migrationBuilder.DropIndex(
                name: "uq_catalog_property_online_booking_settings_property",
                schema: "catalog",
                table: "property_online_booking_settings");

            migrationBuilder.AlterColumn<string>(
                name: "section_title",
                schema: "catalog",
                table: "property_service_booking_settings",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true,
                comment: "Titolo personalizzato della sezione \"prenota i servizi online\" sul sito pubblico.",
                oldClrType: typeof(string),
                oldType: "character varying(255)",
                oldMaxLength: 255,
                oldNullable: true,
                oldComment: "Titolo personalizzato della sezione \"prenota i servizi online\" sul sito pubblico.");

            // xmin di property_service_booking_settings diventa il token di concorrenza: è una colonna di sistema, non si crea.

            migrationBuilder.AddColumn<short>(
                name: "online_booking_block_hours",
                schema: "catalog",
                table: "property_online_booking_settings",
                type: "smallint",
                nullable: true,
                comment: "Ore prima del giorno prenotato (dalla mezzanotte, ora dello stabilimento) in cui si chiude la prenotazione online di postazioni; NULL = mai.");

            // public_id: prima la colonna, poi i valori delle righe esistenti (anche eliminate), poi l'obbligo.
            migrationBuilder.Sql(@"
                ALTER TABLE catalog.map_legend_items ADD COLUMN public_id uuid;
                UPDATE catalog.map_legend_items SET public_id = gen_random_uuid();
                ALTER TABLE catalog.map_legend_items ALTER COLUMN public_id SET NOT NULL;
                COMMENT ON COLUMN catalog.map_legend_items.public_id IS 'Id pubblico (UUIDv7) della voce: la pagina Prenotazioni online aggiorna le voci per id.';");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_property_service_booking_settings_property",
                schema: "catalog",
                table: "property_service_booking_settings",
                column: "property_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_property_online_booking_settings_property",
                schema: "catalog",
                table: "property_online_booking_settings",
                column: "property_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_property_online_booking_settings_block_hours",
                schema: "catalog",
                table: "property_online_booking_settings",
                sql: "online_booking_block_hours IS NULL OR online_booking_block_hours IN (3, 5, 8, 12, 24, 48, 72)");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_map_legend_items_public_id",
                schema: "catalog",
                table: "map_legend_items",
                column: "public_id",
                unique: true);

            // Non sovrapposizione differibile: il salvataggio del pannello la rimanda al commit, così conta lo stato finale
            // (due limiti che si scambiano le date). Le altre scritture restano controllate subito (INITIALLY IMMEDIATE).
            migrationBuilder.Sql(@"
                ALTER TABLE catalog.property_online_stay_limits DROP CONSTRAINT ex_catalog_property_online_stay_limits_no_overlap;
                ALTER TABLE catalog.property_online_stay_limits ADD CONSTRAINT ex_catalog_property_online_stay_limits_no_overlap
                    EXCLUDE USING gist (settings_id WITH =, sector_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
                    WHERE (deleted_at IS NULL) DEFERRABLE INITIALLY IMMEDIATE;
                ALTER TABLE catalog.property_online_allowed_periods DROP CONSTRAINT ex_catalog_property_online_allowed_periods_no_overlap;
                ALTER TABLE catalog.property_online_allowed_periods ADD CONSTRAINT ex_catalog_property_online_allowed_periods_no_overlap
                    EXCLUDE USING gist (settings_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
                    WHERE (deleted_at IS NULL) DEFERRABLE INITIALLY IMMEDIATE;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                ALTER TABLE catalog.property_online_stay_limits DROP CONSTRAINT ex_catalog_property_online_stay_limits_no_overlap;
                ALTER TABLE catalog.property_online_stay_limits ADD CONSTRAINT ex_catalog_property_online_stay_limits_no_overlap
                    EXCLUDE USING gist (settings_id WITH =, sector_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
                    WHERE (deleted_at IS NULL);
                ALTER TABLE catalog.property_online_allowed_periods DROP CONSTRAINT ex_catalog_property_online_allowed_periods_no_overlap;
                ALTER TABLE catalog.property_online_allowed_periods ADD CONSTRAINT ex_catalog_property_online_allowed_periods_no_overlap
                    EXCLUDE USING gist (settings_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
                    WHERE (deleted_at IS NULL);");

            migrationBuilder.DropIndex(
                name: "uq_catalog_property_service_booking_settings_property",
                schema: "catalog",
                table: "property_service_booking_settings");

            migrationBuilder.DropIndex(
                name: "uq_catalog_property_online_booking_settings_property",
                schema: "catalog",
                table: "property_online_booking_settings");

            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_property_online_booking_settings_block_hours",
                schema: "catalog",
                table: "property_online_booking_settings");

            migrationBuilder.DropIndex(
                name: "uq_catalog_map_legend_items_public_id",
                schema: "catalog",
                table: "map_legend_items");


            migrationBuilder.DropColumn(
                name: "online_booking_block_hours",
                schema: "catalog",
                table: "property_online_booking_settings");

            migrationBuilder.DropColumn(
                name: "public_id",
                schema: "catalog",
                table: "map_legend_items");

            migrationBuilder.AlterColumn<string>(
                name: "section_title",
                schema: "catalog",
                table: "property_service_booking_settings",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "Titolo personalizzato della sezione \"prenota i servizi online\" sul sito pubblico.",
                oldClrType: typeof(string),
                oldType: "character varying(2000)",
                oldMaxLength: 2000,
                oldNullable: true,
                oldComment: "Titolo personalizzato della sezione \"prenota i servizi online\" sul sito pubblico.");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_property_service_booking_settings_property",
                schema: "catalog",
                table: "property_service_booking_settings",
                column: "property_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_catalog_property_online_booking_settings_property",
                schema: "catalog",
                table: "property_online_booking_settings",
                column: "property_id",
                unique: true);
        }
    }
}
