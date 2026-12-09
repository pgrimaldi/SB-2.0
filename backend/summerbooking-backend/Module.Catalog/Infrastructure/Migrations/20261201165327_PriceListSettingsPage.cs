using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Module.Catalog.Domain.Enums;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;
using Shared.Localization;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PriceListSettingsPage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_pricing_price_list_stay_prices_stay_days",
                schema: "catalog",
                table: "pricing_price_list_stay_prices");

            migrationBuilder.AlterColumn<WeekendSetting>(
                name: "weekend_setting",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "catalog.weekend_setting",
                nullable: true,
                comment: "Quali giorni contano come weekend per la tariffa weekend.",
                oldClrType: typeof(WeekendSetting),
                oldType: "catalog.weekend_setting",
                oldNullable: true,
                oldDefaultValueSql: "'saturday_sunday'",
                oldComment: "Quali giorni contano come weekend per la tariffa weekend.");

            migrationBuilder.AlterColumn<MonthlySetting>(
                name: "monthly_setting",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "catalog.monthly_setting",
                nullable: true,
                comment: "Come conteggiare la durata 'mese' nel calcolo mensile.",
                oldClrType: typeof(MonthlySetting),
                oldType: "catalog.monthly_setting",
                oldNullable: true,
                oldDefaultValueSql: "'effective_month_duration'",
                oldComment: "Come conteggiare la durata 'mese' nel calcolo mensile.");

            migrationBuilder.AlterColumn<bool>(
                name: "is_sector_restricted",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Limitato alle file/settori di pricing_price_list_sectors (nessuna riga = nessuna fila); false = tutte.",
                oldClrType: typeof(bool),
                oldType: "boolean",
                oldDefaultValue: false,
                oldComment: "Aree abilitate: solo le file/settori con un prezzo in pricing_price_list_sector_prices; false = tutte.");

            migrationBuilder.AddColumn<AppLanguage>(
                name: "default_language",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "catalog.content_language",
                nullable: false,
                defaultValueSql: "'it'",
                comment: "Lingua del nome (name); le altre lingue stanno nelle traduzioni.");

            migrationBuilder.AddColumn<string>(
                name: "included_services",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true,
                comment: "Pacchetti: testo libero dei servizi inclusi.");

            migrationBuilder.AddColumn<bool>(
                name: "is_intermediate_prices_included",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Prezzi intermedi attivi (pricing_price_list_stay_prices).");

            migrationBuilder.AddColumn<bool>(
                name: "is_online_enabled",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Scelta «Prenotazioni online» del pannello; la vendita dipende da sales_channel.");

            migrationBuilder.AlterColumn<decimal>(
                name: "price",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: true,
                comment: "Prezzo per l'intero periodo ridotto, a giornata intera; NULL = nessuno.",
                oldClrType: typeof(decimal),
                oldType: "numeric(12,2)",
                oldPrecision: 12,
                oldScale: 2,
                oldComment: "Prezzo per l'intero periodo ridotto.");

            migrationBuilder.AddColumn<decimal>(
                name: "half_day_price",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: true,
                comment: "Prezzo per l'intero periodo ridotto, a mezza giornata; NULL = nessuno.");

            migrationBuilder.CreateTable(
                name: "pricing_price_list_areas",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    price_list_id = table.Column<long>(type: "bigint", nullable: false, comment: "Listino."),
                    spot_id = table.Column<long>(type: "bigint", nullable: false, comment: "Area della mappa (map_spots con is_area)."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga."),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Soft-delete.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_catalog_pricing_price_list_areas", x => x.id);
                    table.ForeignKey(
                        name: "fk_catalog_pricing_price_list_areas_price_list",
                        column: x => x.price_list_id,
                        principalSchema: "catalog",
                        principalTable: "pricing_price_lists",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_catalog_pricing_price_list_areas_spot",
                        column: x => x.spot_id,
                        principalSchema: "catalog",
                        principalTable: "map_spots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "Aree della mappa abilitate per un pacchetto: dato del pannello, il preventivo non lo guarda.");

            migrationBuilder.CreateTable(
                name: "pricing_price_list_reduced_seasons",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    price_list_id = table.Column<long>(type: "bigint", nullable: false, comment: "Listino."),
                    reduced_season_id = table.Column<long>(type: "bigint", nullable: false, comment: "Prezzo stagionale ridotto (pricing_reduced_seasons)."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga."),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Soft-delete.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_catalog_pricing_price_list_reduced_seasons", x => x.id);
                    table.ForeignKey(
                        name: "fk_catalog_pricing_price_list_reduced_seasons_price_list",
                        column: x => x.price_list_id,
                        principalSchema: "catalog",
                        principalTable: "pricing_price_lists",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_catalog_pricing_price_list_reduced_seasons_reduced_season",
                        column: x => x.reduced_season_id,
                        principalSchema: "catalog",
                        principalTable: "pricing_reduced_seasons",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "Prezzi stagionali ridotti legati a un pacchetto, anche senza prezzi.");

            migrationBuilder.CreateTable(
                name: "pricing_price_list_sectors",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    price_list_id = table.Column<long>(type: "bigint", nullable: false, comment: "Listino."),
                    sector_id = table.Column<long>(type: "bigint", nullable: false, comment: "Fila/settore abilitato."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga."),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Soft-delete.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_catalog_pricing_price_list_sectors", x => x.id);
                    table.ForeignKey(
                        name: "fk_catalog_pricing_price_list_sectors_price_list",
                        column: x => x.price_list_id,
                        principalSchema: "catalog",
                        principalTable: "pricing_price_lists",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_catalog_pricing_price_list_sectors_sector",
                        column: x => x.sector_id,
                        principalSchema: "catalog",
                        principalTable: "map_sectors",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "File/settori in cui si vende un listino limitato (is_sector_restricted).");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_pricing_price_list_stay_prices_stay_days",
                schema: "catalog",
                table: "pricing_price_list_stay_prices",
                sql: "stay_days BETWEEN 1 AND 90");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_pricing_price_list_reduced_prices_any",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices",
                sql: "price IS NOT NULL OR half_day_price IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_pricing_price_list_reduced_prices_half_day_price",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices",
                sql: "half_day_price >= 0");

            migrationBuilder.CreateIndex(
                name: "ix_catalog_pricing_price_list_areas_spot",
                schema: "catalog",
                table: "pricing_price_list_areas",
                column: "spot_id",
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_pricing_price_list_areas_spot",
                schema: "catalog",
                table: "pricing_price_list_areas",
                columns: new[] { "price_list_id", "spot_id" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_catalog_pricing_price_list_reduced_seasons_reduced_season",
                schema: "catalog",
                table: "pricing_price_list_reduced_seasons",
                column: "reduced_season_id",
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_pricing_price_list_reduced_seasons_reduced_season",
                schema: "catalog",
                table: "pricing_price_list_reduced_seasons",
                columns: new[] { "price_list_id", "reduced_season_id" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_catalog_pricing_price_list_sectors_sector",
                schema: "catalog",
                table: "pricing_price_list_sectors",
                column: "sector_id",
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_pricing_price_list_sectors_sector",
                schema: "catalog",
                table: "pricing_price_list_sectors",
                columns: new[] { "price_list_id", "sector_id" },
                unique: true,
                filter: "deleted_at IS NULL");

            // Vendita online: la scelta del pannello parte da quello che si vende oggi.
            migrationBuilder.Sql("UPDATE catalog.pricing_price_lists SET is_online_enabled = true WHERE sales_channel = 'manager_and_online' AND NOT is_online_enabled;");

            // Prezzi intermedi attivi dove ce ne sono.
            migrationBuilder.Sql("UPDATE catalog.pricing_price_lists l SET is_intermediate_prices_included = true WHERE NOT is_intermediate_prices_included AND EXISTS (SELECT 1 FROM catalog.pricing_price_list_period_prices p JOIN catalog.pricing_price_list_stay_prices s ON s.period_price_id = p.id AND s.deleted_at IS NULL WHERE p.price_list_id = l.id AND p.deleted_at IS NULL);");

            // Settori abilitati dei listini limitati: quelli con un prezzo stagionale, come oggi.
            migrationBuilder.Sql("INSERT INTO catalog.pricing_price_list_sectors (price_list_id, sector_id) SELECT DISTINCT sp.price_list_id, sp.sector_id FROM catalog.pricing_price_list_sector_prices sp JOIN catalog.pricing_price_lists l ON l.id = sp.price_list_id WHERE l.is_sector_restricted AND sp.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM catalog.pricing_price_list_sectors x WHERE x.price_list_id = sp.price_list_id AND x.sector_id = sp.sector_id AND x.deleted_at IS NULL);");

            // Prezzi ridotti: la mezza giornata parte uguale al prezzo (oggi vale per tutte e due), e il legame fra pacchetto e voce.
            migrationBuilder.Sql("UPDATE catalog.pricing_price_list_reduced_prices SET half_day_price = price WHERE half_day_price IS NULL AND price IS NOT NULL;");
            migrationBuilder.Sql("INSERT INTO catalog.pricing_price_list_reduced_seasons (price_list_id, reduced_season_id) SELECT DISTINCT r.price_list_id, r.reduced_season_id FROM catalog.pricing_price_list_reduced_prices r WHERE r.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM catalog.pricing_price_list_reduced_seasons x WHERE x.price_list_id = r.price_list_id AND x.reduced_season_id = r.reduced_season_id AND x.deleted_at IS NULL);");

            // Righe «tutte le file» ricopiate per ogni fila che non ne ha una sua, con i prezzi intermedi: i prezzi di oggi non cambiano.
            migrationBuilder.Sql("WITH src AS (SELECT DISTINCT ON (p.price_list_id, p.tariff_period_group, s.id) p.*, s.id AS new_sector FROM catalog.pricing_price_list_period_prices p JOIN catalog.pricing_price_lists l ON l.id = p.price_list_id AND l.deleted_at IS NULL JOIN catalog.map_sectors s ON s.property_id = l.property_id AND s.deleted_at IS NULL WHERE p.deleted_at IS NULL AND p.sector_id IS NULL AND p.tariff_period_group IS NOT NULL AND NOT EXISTS (SELECT 1 FROM catalog.pricing_price_list_period_prices q WHERE q.price_list_id = p.price_list_id AND q.tariff_period_group = p.tariff_period_group AND q.sector_id = s.id AND q.deleted_at IS NULL) ORDER BY p.price_list_id, p.tariff_period_group, s.id, p.id), ins AS (INSERT INTO catalog.pricing_price_list_period_prices (price_list_id, sector_id, tariff_period_group, half_day_price, half_day_weekend_price, daily_price, weekend_price, half_day_7_price, days_7_price, half_day_14_price, days_14_price, half_day_monthly_price, monthly_price) SELECT price_list_id, new_sector, tariff_period_group, half_day_price, half_day_weekend_price, daily_price, weekend_price, half_day_7_price, days_7_price, half_day_14_price, days_14_price, half_day_monthly_price, monthly_price FROM src RETURNING id, price_list_id, sector_id, tariff_period_group) INSERT INTO catalog.pricing_price_list_stay_prices (period_price_id, sector_id, stay_days, price, is_manual_override) SELECT ins.id, ins.sector_id, st.stay_days, st.price, st.is_manual_override FROM ins JOIN src ON src.price_list_id = ins.price_list_id AND src.tariff_period_group = ins.tariff_period_group AND src.new_sector = ins.sector_id JOIN catalog.pricing_price_list_stay_prices st ON st.period_price_id = src.id AND st.deleted_at IS NULL;");

            // Righe senza prezzi: non contano più come uso della fila.
            migrationBuilder.Sql("UPDATE catalog.pricing_price_list_sector_prices SET deleted_at = now(), updated_at = now() WHERE deleted_at IS NULL AND base_price IS NULL AND half_day_price IS NULL;");
            migrationBuilder.Sql("UPDATE catalog.pricing_price_list_period_prices p SET deleted_at = now(), updated_at = now() WHERE deleted_at IS NULL AND COALESCE(half_day_price, half_day_weekend_price, daily_price, weekend_price, half_day_7_price, days_7_price, half_day_14_price, days_14_price, half_day_monthly_price, monthly_price) IS NULL AND NOT EXISTS (SELECT 1 FROM catalog.pricing_price_list_stay_prices s WHERE s.period_price_id = p.id AND s.deleted_at IS NULL);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "pricing_price_list_areas",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "pricing_price_list_reduced_seasons",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "pricing_price_list_sectors",
                schema: "catalog");

            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_pricing_price_list_stay_prices_stay_days",
                schema: "catalog",
                table: "pricing_price_list_stay_prices");

            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_pricing_price_list_reduced_prices_any",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices");

            migrationBuilder.DropCheckConstraint(
                name: "ck_catalog_pricing_price_list_reduced_prices_half_day_price",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices");

            migrationBuilder.DropColumn(
                name: "default_language",
                schema: "catalog",
                table: "pricing_price_lists");

            migrationBuilder.DropColumn(
                name: "included_services",
                schema: "catalog",
                table: "pricing_price_lists");

            migrationBuilder.DropColumn(
                name: "is_intermediate_prices_included",
                schema: "catalog",
                table: "pricing_price_lists");

            migrationBuilder.DropColumn(
                name: "is_online_enabled",
                schema: "catalog",
                table: "pricing_price_lists");

            migrationBuilder.DropColumn(
                name: "half_day_price",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices");

            migrationBuilder.AlterColumn<WeekendSetting>(
                name: "weekend_setting",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "catalog.weekend_setting",
                nullable: true,
                defaultValueSql: "'saturday_sunday'",
                comment: "Quali giorni contano come weekend per la tariffa weekend.",
                oldClrType: typeof(WeekendSetting),
                oldType: "catalog.weekend_setting",
                oldNullable: true,
                oldComment: "Quali giorni contano come weekend per la tariffa weekend.");

            migrationBuilder.AlterColumn<MonthlySetting>(
                name: "monthly_setting",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "catalog.monthly_setting",
                nullable: true,
                defaultValueSql: "'effective_month_duration'",
                comment: "Come conteggiare la durata 'mese' nel calcolo mensile.",
                oldClrType: typeof(MonthlySetting),
                oldType: "catalog.monthly_setting",
                oldNullable: true,
                oldComment: "Come conteggiare la durata 'mese' nel calcolo mensile.");

            migrationBuilder.AlterColumn<bool>(
                name: "is_sector_restricted",
                schema: "catalog",
                table: "pricing_price_lists",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Aree abilitate: solo le file/settori con un prezzo in pricing_price_list_sector_prices; false = tutte.",
                oldClrType: typeof(bool),
                oldType: "boolean",
                oldDefaultValue: false,
                oldComment: "Limitato alle file/settori di pricing_price_list_sectors (nessuna riga = nessuna fila); false = tutte.");

            migrationBuilder.AlterColumn<decimal>(
                name: "price",
                schema: "catalog",
                table: "pricing_price_list_reduced_prices",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m,
                comment: "Prezzo per l'intero periodo ridotto.",
                oldClrType: typeof(decimal),
                oldType: "numeric(12,2)",
                oldPrecision: 12,
                oldScale: 2,
                oldNullable: true,
                oldComment: "Prezzo per l'intero periodo ridotto, a giornata intera; NULL = nessuno.");

            migrationBuilder.AddCheckConstraint(
                name: "ck_catalog_pricing_price_list_stay_prices_stay_days",
                schema: "catalog",
                table: "pricing_price_list_stay_prices",
                sql: "stay_days BETWEEN 1 AND 366");
        }
    }
}
