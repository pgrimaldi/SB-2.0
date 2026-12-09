using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Catalog.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SeasonPeriodKeyCounter : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "next_period_group_key",
                schema: "catalog",
                table: "pricing_seasons",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0,
                comment: "Chiave del prossimo periodo creato, unica per le due stagioni: le chiavi non si riusano (il rinnovo abbina i periodi per chiave).");

            // Una chiave non si riusa mai, in nessuna delle due stagioni: si parte da 1 più la più alta già usata, contando
            // anche le righe eliminate e le tabelle dei prezzi. La utility di migrazione ricalcola lo stesso dopo il travaso.
            migrationBuilder.Sql(@"
                UPDATE catalog.pricing_seasons s
                   SET next_period_group_key = 1 + GREATEST(
                         COALESCE((SELECT MAX(tp.period_group_key) FROM catalog.pricing_tariff_periods tp WHERE tp.season_id = s.id), -1),
                         COALESCE((SELECT MAX(np.period_group_key) FROM catalog.pricing_next_season_periods np WHERE np.season_id = s.id), -1),
                         COALESCE((SELECT MAX(pp.tariff_period_group) FROM catalog.pricing_price_list_period_prices pp
                                     JOIN catalog.pricing_price_lists pl ON pl.id = pp.price_list_id WHERE pl.property_id = s.property_id), -1),
                         COALESCE((SELECT MAX(ap.tariff_period_group) FROM catalog.agreement_price_list_period_prices ap
                                     JOIN catalog.agreement_price_lists al ON al.id = ap.price_list_id
                                     JOIN catalog.agreement_partners pa ON pa.id = al.partner_id WHERE pa.property_id = s.property_id), -1),
                         COALESCE((SELECT MAX(sp.tariff_period_group) FROM catalog.service_sale_item_period_prices sp
                                     JOIN catalog.service_sale_items si ON si.id = sp.sale_item_id WHERE si.property_id = s.property_id), -1),
                         COALESCE((SELECT MAX(ho.period_group_key) FROM catalog.service_hourly_options ho
                                     JOIN catalog.service_sale_items si ON si.id = ho.sale_item_id WHERE si.property_id = s.property_id), -1),
                         COALESCE((SELECT MAX(sg.tariff_period_group) FROM catalog.pricing_suggested_prices sg WHERE sg.property_id = s.property_id), -1));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "next_period_group_key",
                schema: "catalog",
                table: "pricing_seasons");
        }
    }
}
