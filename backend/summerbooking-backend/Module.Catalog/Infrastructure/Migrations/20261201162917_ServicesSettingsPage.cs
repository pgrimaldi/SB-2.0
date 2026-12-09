using Microsoft.EntityFrameworkCore.Migrations;
using Shared.Localization;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ServicesSettingsPage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<short>(
                name: "average_meal_minutes",
                schema: "catalog",
                table: "table_services",
                type: "smallint",
                nullable: true,
                comment: "Durata media del pasto in minuti: libera il tavolo per la fascia successiva; NULL = non indicata (Booking tiene il tavolo un'ora e mezza).",
                oldClrType: typeof(short),
                oldType: "smallint",
                oldComment: "Durata media del pasto in minuti: libera il tavolo per la fascia successiva.");

            migrationBuilder.AddColumn<AppLanguage>(
                name: "default_language",
                schema: "catalog",
                table: "table_services",
                type: "catalog.content_language",
                nullable: false,
                defaultValueSql: "'it'",
                comment: "Lingua del nome e della descrizione del servizio tavoli (name, description); le altre lingue stanno nelle traduzioni.");

            migrationBuilder.AlterColumn<long>(
                name: "icon_asset_id",
                schema: "catalog",
                table: "service_type_icons",
                type: "bigint",
                nullable: true,
                comment: "Il file icona; NULL finché l'immagine non è caricata.",
                oldClrType: typeof(long),
                oldType: "bigint",
                oldComment: "Il file icona.");

            migrationBuilder.AddColumn<string>(
                name: "code",
                schema: "catalog",
                table: "service_type_icons",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Codice fisso con cui il gestionale sceglie l'icona; NULL = non selezionabile per codice.");

            migrationBuilder.AddColumn<AppLanguage>(
                name: "default_language",
                schema: "catalog",
                table: "service_sale_items",
                type: "catalog.content_language",
                nullable: false,
                defaultValueSql: "'it'",
                comment: "Lingua del nome e della descrizione del servizio (name, description); le altre lingue stanno nelle traduzioni.");

            migrationBuilder.AddColumn<AppLanguage>(
                name: "default_language",
                schema: "catalog",
                table: "automatic_prices",
                type: "catalog.content_language",
                nullable: false,
                defaultValueSql: "'it'",
                comment: "Lingua del nome e della descrizione del prezzo automatico (name, description); le altre lingue stanno nelle traduzioni.");

            migrationBuilder.CreateIndex(
                name: "uq_catalog_service_type_icons_type_code",
                schema: "catalog",
                table: "service_type_icons",
                columns: new[] { "type", "code" },
                unique: true,
                filter: "code IS NOT NULL AND deleted_at IS NULL");

            // Codici delle icone del gestionale: righe del catalogo che corrispondono per nome, poi le righe mancanti (senza
            // immagine, da caricare). Opzioni di prenotazione di bar e servizi senza giorni né massimo per fascia.
            migrationBuilder.Sql(@"UPDATE catalog.service_type_icons i SET code = m.code, updated_at = now() FROM (VALUES ('bar', 'coffee', 'Coffee'), ('bar', 'cocktail', 'Cocktail'), ('bar', 'burger', 'Burger'), ('bar', 'mug', 'Mug'), ('bar', 'pizzeria', 'PizzaSlice'), ('bar', 'restaurant', 'Cutlery'), ('normal', 'surf', 'Surfing'), ('normal', 'kitesurf', 'Kitesurfing'), ('normal', 'beach volley', 'Volleyball'), ('normal', 'beach tennis', 'Tennis'), ('normal', 'pool', 'Pool'), ('normal', 'cabin', 'Cabin'), ('normal', 'accessiblity', 'Accessible'), ('normal', 'secure parking', 'Parking'), ('normal', 'bicycle parking', 'Bicycle'), ('normal', 'safety-deposit', 'Locker'), ('normal', 'accesible shower', 'Shower'), ('hourly', 'surf', 'Surfing'), ('hourly', 'kitesurf', 'Kitesurfing'), ('hourly', 'beach volley', 'Volleyball'), ('hourly', 'beach tennis', 'Tennis'), ('hourly', 'pool', 'Pool'), ('hourly', 'cabin', 'Cabin'), ('hourly', 'accessiblity', 'Accessible'), ('hourly', 'secure parking', 'Parking'), ('hourly', 'bicycle parking', 'Bicycle'), ('hourly', 'safety-deposit', 'Locker'), ('hourly', 'accesible shower', 'Shower')) AS m(type, name, code) WHERE i.id = (SELECT min(x.id) FROM catalog.service_type_icons x WHERE x.type::text = m.type AND lower(x.name) = m.name AND x.deleted_at IS NULL) AND i.code IS NULL AND NOT EXISTS (SELECT 1 FROM catalog.service_type_icons y WHERE y.type::text = m.type AND y.code = m.code AND y.deleted_at IS NULL)");
            migrationBuilder.Sql(@"INSERT INTO catalog.service_type_icons (public_id, type, name, code, is_active) SELECT gen_random_uuid(), c.type::catalog.service_sale_kind, c.code, c.code, true FROM (VALUES ('bar', 'Coffee'), ('bar', 'Croissant'), ('bar', 'Cocktail'), ('bar', 'Juice'), ('bar', 'Drink'), ('bar', 'WaterBottle'), ('bar', 'Beer'), ('bar', 'Jam'), ('bar', 'Cookie'), ('bar', 'Macaron'), ('bar', 'IceCream'), ('bar', 'Cupcake'), ('bar', 'RoomService'), ('bar', 'Mug'), ('bar', 'PizzaSlice'), ('bar', 'Sandwich'), ('bar', 'Cutlery'), ('bar', 'Burger'), ('bar', 'FastFood'), ('bar', 'RiceBowl'), ('bar', 'Cake'), ('bar', 'Pancakes'), ('normal', 'Surfing'), ('normal', 'Surfboard'), ('normal', 'Sailing'), ('normal', 'Kitesurfing'), ('normal', 'Volleyball'), ('normal', 'Baseball'), ('normal', 'Basketball'), ('normal', 'Cricket'), ('normal', 'SportsField'), ('normal', 'Tennis'), ('normal', 'Pool'), ('normal', 'Locker'), ('normal', 'Lock'), ('normal', 'Cabin'), ('normal', 'Shower'), ('normal', 'Baby'), ('normal', 'Accessible'), ('normal', 'Parking'), ('normal', 'Pets'), ('normal', 'Motorcycle'), ('normal', 'Bicycle'), ('hourly', 'Surfing'), ('hourly', 'Surfboard'), ('hourly', 'Sailing'), ('hourly', 'Kitesurfing'), ('hourly', 'Volleyball'), ('hourly', 'Baseball'), ('hourly', 'Basketball'), ('hourly', 'Cricket'), ('hourly', 'SportsField'), ('hourly', 'Tennis'), ('hourly', 'Pool'), ('hourly', 'Locker'), ('hourly', 'Lock'), ('hourly', 'Cabin'), ('hourly', 'Shower'), ('hourly', 'Baby'), ('hourly', 'Accessible'), ('hourly', 'Parking'), ('hourly', 'Pets'), ('hourly', 'Motorcycle'), ('hourly', 'Bicycle')) AS c(type, code) WHERE NOT EXISTS (SELECT 1 FROM catalog.service_type_icons y WHERE y.type::text = c.type AND y.code = c.code AND y.deleted_at IS NULL)");
            migrationBuilder.Sql(@"UPDATE catalog.service_booking_options o SET weekdays = '{}', max_per_slot = NULL, updated_at = now() FROM catalog.service_sale_items s WHERE s.id = o.sale_item_id AND s.kind <> 'hourly' AND (cardinality(o.weekdays) > 0 OR o.max_per_slot IS NOT NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_catalog_service_type_icons_type_code",
                schema: "catalog",
                table: "service_type_icons");

            migrationBuilder.DropColumn(
                name: "default_language",
                schema: "catalog",
                table: "table_services");

            migrationBuilder.DropColumn(
                name: "code",
                schema: "catalog",
                table: "service_type_icons");

            migrationBuilder.DropColumn(
                name: "default_language",
                schema: "catalog",
                table: "service_sale_items");

            migrationBuilder.DropColumn(
                name: "default_language",
                schema: "catalog",
                table: "automatic_prices");

            migrationBuilder.AlterColumn<short>(
                name: "average_meal_minutes",
                schema: "catalog",
                table: "table_services",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0,
                comment: "Durata media del pasto in minuti: libera il tavolo per la fascia successiva.",
                oldClrType: typeof(short),
                oldType: "smallint",
                oldNullable: true,
                oldComment: "Durata media del pasto in minuti: libera il tavolo per la fascia successiva; NULL = non indicata (Booking tiene il tavolo un'ora e mezza).");

            migrationBuilder.AlterColumn<long>(
                name: "icon_asset_id",
                schema: "catalog",
                table: "service_type_icons",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                comment: "Il file icona.",
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true,
                oldComment: "Il file icona; NULL finché l'immagine non è caricata.");
        }
    }
}
