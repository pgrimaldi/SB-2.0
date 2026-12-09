using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Module.Catalog.Domain.Enums;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class DiscountPeriodDays : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterTable(
                name: "pricing_discount_time_ranges",
                schema: "catalog",
                comment: "Fasce orarie di validità di uno sconto senza periodi; con i periodi le fasce stanno in pricing_discount_period_time_ranges.",
                oldComment: "Fasce orarie di validità di uno sconto.");

            migrationBuilder.AlterTable(
                name: "pricing_discount_date_ranges",
                schema: "catalog",
                comment: "Periodo di validità di un voucher sconto, con i suoi giorni; i periodi dello stesso sconto non si sovrappongono.",
                oldComment: "Finestra di validità (una fra eventualmente più) di un voucher sconto.");

            migrationBuilder.AddColumn<Weekday[]>(
                name: "weekdays",
                schema: "catalog",
                table: "pricing_discount_date_ranges",
                type: "catalog.weekday[]",
                nullable: false,
                defaultValueSql: "'{}'",
                comment: "Giorni di validità nel periodo; vuoto = tutti.");

            migrationBuilder.CreateTable(
                name: "pricing_discount_period_time_ranges",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    date_range_id = table.Column<long>(type: "bigint", nullable: false, comment: "Periodo di validità (pricing_discount_date_ranges)."),
                    time_from = table.Column<TimeOnly>(type: "time", nullable: false, comment: "Inizio della fascia."),
                    time_to = table.Column<TimeOnly>(type: "time", nullable: false, comment: "Fine della fascia."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga."),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Soft-delete.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_catalog_pricing_discount_period_time_ranges", x => x.id);
                    table.CheckConstraint("ck_catalog_pricing_discount_period_time_ranges_range", "time_to > time_from");
                    table.ForeignKey(
                        name: "fk_catalog_pricing_discount_period_time_ranges_date_range",
                        column: x => x.date_range_id,
                        principalSchema: "catalog",
                        principalTable: "pricing_discount_date_ranges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                },
                comment: "Fasce orarie di un periodo di validità di uno sconto.");

            migrationBuilder.CreateIndex(
                name: "ix_catalog_pricing_discount_period_time_ranges_date_range",
                schema: "catalog",
                table: "pricing_discount_period_time_ranges",
                column: "date_range_id",
                filter: "deleted_at IS NULL");

            // Codici senza spazi ai lati e «tutto tranne» senza scelte portato a «tutto», che sconta le stesse righe.
            migrationBuilder.Sql("UPDATE catalog.pricing_discounts SET code = btrim(code) WHERE code <> btrim(code);");
            migrationBuilder.Sql(@"
UPDATE catalog.pricing_discounts d SET scope = 'all', updated_at = now()
WHERE d.scope = 'without_custom' AND cardinality(d.applies_to_service_categories) = 0
  AND NOT EXISTS (SELECT 1 FROM catalog.pricing_discount_sectors s WHERE s.discount_id = d.id AND s.deleted_at IS NULL);");

            // Righe figlie rimaste vive di sconti eliminati.
            foreach (var child in new[] { "pricing_discount_sectors", "pricing_discount_date_ranges", "pricing_discount_time_ranges" })
                migrationBuilder.Sql($@"
UPDATE catalog.{child} c SET deleted_at = d.deleted_at, updated_at = now()
FROM catalog.pricing_discounts d
WHERE d.id = c.discount_id AND d.deleted_at IS NOT NULL AND c.deleted_at IS NULL;");

            // Periodi sovrapposti dello stesso sconto uniti in uno: hanno tutti i giorni e le fasce dello sconto, e una
            // prenotazione può stare a cavallo di più periodi, quindi lo sconto vale negli stessi giorni.
            migrationBuilder.Sql(@"
WITH r AS (
    SELECT id, discount_id, starts_on, ends_on,
           MAX(ends_on) OVER (PARTITION BY discount_id ORDER BY starts_on, id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS prev_end
    FROM catalog.pricing_discount_date_ranges WHERE deleted_at IS NULL
), g AS (
    SELECT *, SUM(CASE WHEN prev_end IS NULL OR starts_on > prev_end THEN 1 ELSE 0 END)
              OVER (PARTITION BY discount_id ORDER BY starts_on, id) AS island
    FROM r
), m AS (
    SELECT discount_id, island, MIN(id) AS keep_id, MIN(starts_on) AS starts_on, MAX(ends_on) AS ends_on
    FROM g GROUP BY discount_id, island HAVING COUNT(*) > 1
), kept AS (
    UPDATE catalog.pricing_discount_date_ranges d SET starts_on = m.starts_on, ends_on = m.ends_on, updated_at = now()
    FROM m WHERE d.id = m.keep_id
    RETURNING d.id
)
UPDATE catalog.pricing_discount_date_ranges d SET deleted_at = now(), updated_at = now()
FROM g JOIN m ON m.discount_id = g.discount_id AND m.island = g.island
WHERE d.id = g.id AND g.id <> m.keep_id;");

            // Giorni e fasce dello sconto copiati in ogni suo periodo; sullo sconto restano solo se non ha periodi.
            migrationBuilder.Sql(@"
UPDATE catalog.pricing_discount_date_ranges r SET weekdays = d.weekdays, updated_at = now()
FROM catalog.pricing_discounts d
WHERE d.id = r.discount_id AND r.deleted_at IS NULL AND cardinality(d.weekdays) > 0;");
            migrationBuilder.Sql(@"
INSERT INTO catalog.pricing_discount_period_time_ranges (date_range_id, time_from, time_to)
SELECT r.id, t.time_from, t.time_to
FROM catalog.pricing_discount_date_ranges r
JOIN catalog.pricing_discount_time_ranges t ON t.discount_id = r.discount_id AND t.deleted_at IS NULL
WHERE r.deleted_at IS NULL;");
            migrationBuilder.Sql(@"
UPDATE catalog.pricing_discounts d SET weekdays = '{}', updated_at = now()
WHERE cardinality(d.weekdays) > 0
  AND EXISTS (SELECT 1 FROM catalog.pricing_discount_date_ranges r WHERE r.discount_id = d.id AND r.deleted_at IS NULL);");
            migrationBuilder.Sql(@"
UPDATE catalog.pricing_discount_time_ranges t SET deleted_at = now(), updated_at = now()
WHERE t.deleted_at IS NULL
  AND EXISTS (SELECT 1 FROM catalog.pricing_discount_date_ranges r WHERE r.discount_id = t.discount_id AND r.deleted_at IS NULL);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "pricing_discount_period_time_ranges",
                schema: "catalog");

            migrationBuilder.DropColumn(
                name: "weekdays",
                schema: "catalog",
                table: "pricing_discount_date_ranges");

            migrationBuilder.AlterTable(
                name: "pricing_discount_time_ranges",
                schema: "catalog",
                comment: "Fasce orarie di validità di uno sconto.",
                oldComment: "Fasce orarie di validità di uno sconto senza periodi; con i periodi le fasce stanno in pricing_discount_period_time_ranges.");

            migrationBuilder.AlterTable(
                name: "pricing_discount_date_ranges",
                schema: "catalog",
                comment: "Finestra di validità (una fra eventualmente più) di un voucher sconto.",
                oldComment: "Periodo di validità di un voucher sconto, con i suoi giorni; i periodi dello stesso sconto non si sovrappongono.");
        }
    }
}
