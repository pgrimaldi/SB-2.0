using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class BeachElementCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "code",
                schema: "catalog",
                table: "map_beach_elements",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Codice fisso degli elementi di base (snake_case, es. shower), che i client usano per riconoscerli anche se il nome cambia; NULL per quelli aggiunti dal systemadmin, che non lo modifica.");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_map_beach_elements_code",
                schema: "catalog",
                table: "map_beach_elements",
                column: "code",
                unique: true,
                filter: "deleted_at IS NULL");

            // Gli elementi di base: si rimettono dove mancano (un travaso dei dati poteva averli svuotati) e ricevono il
            // codice fisso. Un elemento con lo stesso nome aggiunto nel frattempo dal systemadmin resta com'è.
            migrationBuilder.Sql("""
                WITH base(public_id, code, name, sort_order) AS (VALUES
                    ('01a17392-d440-7929-9abe-c52721203dd2'::uuid, 'walkway_1', 'Passerella 1', 1),
                    ('01a17392-d441-7048-bf11-741faa331234'::uuid, 'walkway_2', 'Passerella 2', 2),
                    ('01a17392-d442-7b9b-a612-c54e649a0a8d'::uuid, 'walkway_3', 'Passerella 3', 3),
                    ('01a17392-d443-763c-a6b7-8008fa712a80'::uuid, 'lawn', 'Prato', 4),
                    ('01a17392-d444-7752-9853-8785b7e8b1da'::uuid, 'shower', 'Doccia', 5),
                    ('01a17392-d445-7cc9-8374-cdd51bc8ca55'::uuid, 'lifeguard', 'Guarda spiaggia', 6),
                    ('01a17392-d446-7271-a099-4ccaf7a95501'::uuid, 'plant', 'Pianta', 7),
                    ('01a17392-d447-71a1-984e-23bb0fb57f9e'::uuid, 'bar', 'Bar', 8),
                    ('01a17392-d448-7820-bccc-02eab8772550'::uuid, 'entrance', 'Ingresso', 9),
                    ('01a17392-d449-7ab8-a310-ad4e53a644b5'::uuid, 'tower', 'Torretta', 10)),
                inserted AS (
                    INSERT INTO catalog.map_beach_elements (public_id, name, sort_order)
                    SELECT b.public_id, b.name, b.sort_order FROM base b
                    WHERE NOT EXISTS (SELECT 1 FROM catalog.map_beach_elements e
                                      WHERE e.public_id = b.public_id OR (e.name = b.name AND e.deleted_at IS NULL))
                    RETURNING public_id)
                SELECT count(*) FROM inserted;

                UPDATE catalog.map_beach_elements e SET code = b.code
                FROM (VALUES
                    ('01a17392-d440-7929-9abe-c52721203dd2'::uuid, 'walkway_1'), ('01a17392-d441-7048-bf11-741faa331234'::uuid, 'walkway_2'),
                    ('01a17392-d442-7b9b-a612-c54e649a0a8d'::uuid, 'walkway_3'), ('01a17392-d443-763c-a6b7-8008fa712a80'::uuid, 'lawn'),
                    ('01a17392-d444-7752-9853-8785b7e8b1da'::uuid, 'shower'), ('01a17392-d445-7cc9-8374-cdd51bc8ca55'::uuid, 'lifeguard'),
                    ('01a17392-d446-7271-a099-4ccaf7a95501'::uuid, 'plant'), ('01a17392-d447-71a1-984e-23bb0fb57f9e'::uuid, 'bar'),
                    ('01a17392-d448-7820-bccc-02eab8772550'::uuid, 'entrance'), ('01a17392-d449-7ab8-a310-ad4e53a644b5'::uuid, 'tower')
                ) AS b(public_id, code)
                WHERE e.public_id = b.public_id;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_catalog_map_beach_elements_code",
                schema: "catalog",
                table: "map_beach_elements");

            migrationBuilder.DropColumn(
                name: "code",
                schema: "catalog",
                table: "map_beach_elements");
        }
    }
}
