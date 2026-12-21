using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Module.Payment.Domain.Enums;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PaymentsLedgerRemindersCards : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_wallet_transactions_reverses_transaction_id",
                schema: "payment",
                table: "wallet_transactions");

            migrationBuilder.DropIndex(
                name: "uq_payment_gateway_commission_settings_property",
                schema: "payment",
                table: "gateway_commission_settings");

            // L'esenzione unica di prima non si porta (nessuno è esente): la colonna va tolta prima del suo tipo.
            migrationBuilder.DropColumn(
                name: "exemption",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded")
                .Annotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .Annotation("Npgsql:Enum:payment.due_reminder_kind", "receivable,payable")
                .Annotation("Npgsql:Enum:payment.due_reminder_status", "unpaid,paid")
                .Annotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .Annotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment,top_up")
                .Annotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .Annotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split")
                .Annotation("Npgsql:Enum:payment.online_method", "card,apple_pay,google_pay,paypal,klarna,satispay")
                .Annotation("Npgsql:Enum:payment.online_payment_type", "pay_now,advance_balance,pay_at_property")
                .Annotation("Npgsql:Enum:payment.payment_mode", "cash,credit_card,bank_transfer,other,prepaid_card,online_card,paypal,klarna,satispay")
                .Annotation("Npgsql:Enum:payment.payment_request_origin", "booking_detail,booking_creation,unknown")
                .Annotation("Npgsql:Enum:payment.payment_request_status", "pending,paid,canceled,expired,failed")
                .Annotation("Npgsql:Enum:payment.pos_charge_status", "recorded,voided")
                .Annotation("Npgsql:Enum:payment.pos_system", "ofsale,teamsystem")
                .Annotation("Npgsql:Enum:payment.refund_reason", "requested_by_customer,booking_canceled,duplicate,fraudulent,other")
                .Annotation("Npgsql:Enum:payment.refund_status", "pending,succeeded,failed,canceled")
                .Annotation("Npgsql:Enum:payment.sales_channel", "redirect_checkout,iframe")
                .Annotation("Npgsql:Enum:payment.transaction_subject", "reservation,service_reservation")
                .Annotation("Npgsql:Enum:payment.wallet_kind", "prepaid_card,resale_credit")
                .Annotation("Npgsql:Enum:payment.wallet_movement_source", "top_up,service_consumption,resale_credit_earned,reservation_settlement,reversal,adjustment,expiry")
                .Annotation("Npgsql:Enum:payment.wallet_movement_type", "credit,debit")
                .Annotation("Npgsql:Enum:payment.wallet_status", "active,blocked,closed")
                .Annotation("Npgsql:Enum:payment.webhook_processing_status", "received,processed,ignored,failed")
                .Annotation("Npgsql:Enum:payment.webhook_provider", "stripe")
                .OldAnnotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded")
                .OldAnnotation("Npgsql:Enum:payment.commission_exemption", "none,iframe_only,always")
                .OldAnnotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .OldAnnotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .OldAnnotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment")
                .OldAnnotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .OldAnnotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split")
                .OldAnnotation("Npgsql:Enum:payment.online_payment_type", "pay_now,advance_balance,pay_at_property")
                .OldAnnotation("Npgsql:Enum:payment.payment_mode", "cash,credit_card,bank_transfer,other")
                .OldAnnotation("Npgsql:Enum:payment.payment_request_origin", "booking_detail,booking_creation,unknown")
                .OldAnnotation("Npgsql:Enum:payment.payment_request_status", "pending,paid,canceled,expired,failed")
                .OldAnnotation("Npgsql:Enum:payment.pos_charge_status", "recorded,voided")
                .OldAnnotation("Npgsql:Enum:payment.pos_system", "ofsale,teamsystem")
                .OldAnnotation("Npgsql:Enum:payment.refund_reason", "requested_by_customer,booking_canceled,duplicate,fraudulent,other")
                .OldAnnotation("Npgsql:Enum:payment.refund_status", "pending,succeeded,failed,canceled")
                .OldAnnotation("Npgsql:Enum:payment.sales_channel", "redirect_checkout,iframe")
                .OldAnnotation("Npgsql:Enum:payment.transaction_subject", "reservation,service_reservation")
                .OldAnnotation("Npgsql:Enum:payment.wallet_kind", "prepaid_card,resale_credit")
                .OldAnnotation("Npgsql:Enum:payment.wallet_movement_source", "top_up,service_consumption,resale_credit_earned,reservation_settlement,reversal,adjustment,expiry")
                .OldAnnotation("Npgsql:Enum:payment.wallet_movement_type", "credit,debit")
                .OldAnnotation("Npgsql:Enum:payment.wallet_status", "active,blocked,closed")
                .OldAnnotation("Npgsql:Enum:payment.webhook_processing_status", "received,processed,ignored,failed")
                .OldAnnotation("Npgsql:Enum:payment.webhook_provider", "stripe");

            migrationBuilder.AlterTable(
                name: "gateway_commission_settings",
                schema: "payment",
                comment: "Commissione di Summer Booking sui pagamenti online, per stabilimento e canale: percentuale più fisso, oppure esente.",
                oldComment: "Tasso di commissione trattenuto dalla piattaforma sugli incassi online, per stabilimento e canale.");

            migrationBuilder.AddColumn<string>(
                name: "booking_number_snapshot",
                schema: "payment",
                table: "ledger_entries",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Numero della prenotazione copiato da Booking per l'elenco «Transazioni» (ricerca e ordinamento senza join fra schemi).");

            migrationBuilder.AddColumn<string>(
                name: "note",
                schema: "payment",
                table: "ledger_entries",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true,
                comment: "Nota libera del gestore sul movimento.");

            migrationBuilder.AddColumn<long>(
                name: "replaces_entry_id",
                schema: "payment",
                table: "ledger_entries",
                type: "bigint",
                nullable: true,
                comment: "Modifica: id del movimento sostituito da questa riga (quello sostituito ha il suo storno). Al massimo una sostituzione per movimento.");

            migrationBuilder.AddColumn<string>(
                name: "spot_labels_snapshot",
                schema: "payment",
                table: "ledger_entries",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true,
                comment: "Postazioni della prenotazione copiate da Booking, separate da virgola, per l'elenco «Transazioni».");

            migrationBuilder.AddColumn<bool>(
                name: "beach_iframe_exempt",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Nessuna commissione su prenotazioni delle postazioni dall'iframe sul sito dello stabilimento: il cliente paga il prezzo e lo stabilimento i costi di Stripe.");

            migrationBuilder.AddColumn<decimal>(
                name: "beach_iframe_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0.50m,
                comment: "Fisso in euro aggiunto alla percentuale su prenotazioni delle postazioni dall'iframe sul sito dello stabilimento.");

            migrationBuilder.AddColumn<decimal>(
                name: "beach_iframe_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta su prenotazioni delle postazioni dall'iframe sul sito dello stabilimento.");

            migrationBuilder.AddColumn<bool>(
                name: "beach_site_exempt",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Nessuna commissione su prenotazioni delle postazioni dal sito Summer Booking e dall'app: il cliente paga il prezzo e lo stabilimento i costi di Stripe.");

            migrationBuilder.AddColumn<decimal>(
                name: "beach_site_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0.50m,
                comment: "Fisso in euro aggiunto alla percentuale su prenotazioni delle postazioni dal sito Summer Booking e dall'app.");

            migrationBuilder.AddColumn<decimal>(
                name: "beach_site_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta su prenotazioni delle postazioni dal sito Summer Booking e dall'app.");

            migrationBuilder.AddColumn<bool>(
                name: "payment_link_exempt",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Nessuna commissione su link di pagamento e tavoli: il cliente paga il prezzo e lo stabilimento i costi di Stripe.");

            migrationBuilder.AddColumn<decimal>(
                name: "payment_link_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0.50m,
                comment: "Fisso in euro aggiunto alla percentuale su link di pagamento e tavoli.");

            migrationBuilder.AddColumn<decimal>(
                name: "payment_link_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta su link di pagamento e tavoli.");

            migrationBuilder.AddColumn<bool>(
                name: "services_iframe_exempt",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Nessuna commissione su servizi prenotati dall'iframe: il cliente paga il prezzo e lo stabilimento i costi di Stripe.");

            migrationBuilder.AddColumn<decimal>(
                name: "services_iframe_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0.50m,
                comment: "Fisso in euro aggiunto alla percentuale su servizi prenotati dall'iframe.");

            migrationBuilder.AddColumn<decimal>(
                name: "services_iframe_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta su servizi prenotati dall'iframe.");

            migrationBuilder.AddColumn<bool>(
                name: "services_site_exempt",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Nessuna commissione su servizi prenotati dal sito Summer Booking e dall'app: il cliente paga il prezzo e lo stabilimento i costi di Stripe.");

            migrationBuilder.AddColumn<decimal>(
                name: "services_site_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0.50m,
                comment: "Fisso in euro aggiunto alla percentuale su servizi prenotati dal sito Summer Booking e dall'app.");

            migrationBuilder.AddColumn<decimal>(
                name: "services_site_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta su servizi prenotati dal sito Summer Booking e dall'app.");

            // xmin è una colonna di sistema: il token di concorrenza la legge, non va creata.
            // Commissione per canale: il sito (e l'app) e il link prendono la percentuale «online» di prima, gli iframe quella
            // «iframe», il fisso resta quello di prima. Nessuno è esente: le esenzioni di oggi non si portano.
            migrationBuilder.Sql(@"
UPDATE payment.gateway_commission_settings SET
    beach_site_rate = online_rate, services_site_rate = online_rate, payment_link_rate = online_rate,
    beach_iframe_rate = iframe_rate, services_iframe_rate = iframe_rate,
    beach_site_fixed_fee = fixed_fee_amount, beach_iframe_fixed_fee = fixed_fee_amount, services_site_fixed_fee = fixed_fee_amount,
    services_iframe_fixed_fee = fixed_fee_amount, payment_link_fixed_fee = fixed_fee_amount;");

            migrationBuilder.DropColumn(
                name: "fixed_fee_amount",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "iframe_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "online_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.CreateTable(
                name: "due_reminders",
                schema: "payment",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    public_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "Id pubblico del promemoria."),
                    property_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.properties, copiato — nessuna FK cross-schema."),
                    kind = table.Column<DueReminderKind>(type: "payment.due_reminder_kind", nullable: false, comment: "Da ricevere (receivable) o da pagare (payable)."),
                    status = table.Column<DueReminderStatus>(type: "payment.due_reminder_status", nullable: false, comment: "Pagato o no: lo cambia solo il gestore."),
                    customer_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "public_id di identity.customer_customers, copiato — nessuna FK cross-schema; facoltativo."),
                    counterparty_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false, comment: "Con chi è il conto, come lo ha scritto il gestore."),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true, comment: "Per cosa è il pagamento."),
                    amount = table.Column<decimal>(type: "numeric(12,2)", nullable: false, comment: "Importo in euro."),
                    due_date = table.Column<DateOnly>(type: "date", nullable: false, comment: "Giorno di scadenza (calendario italiano)."),
                    repeat_every_days = table.Column<short>(type: "smallint", nullable: true, comment: "Scadenza che si ripete: segnata pagata, ne nasce una nuova dopo questi giorni."),
                    note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true, comment: "Nota libera."),
                    paid_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Quando è stato segnato pagato."),
                    due_soon_notified_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Avviso di scadenza vicina mandato; si azzera cambiando la data."),
                    overdue_notifications = table.Column<short>(type: "smallint", nullable: false, comment: "Avvisi di scadenza superata mandati per la data attuale."),
                    last_overdue_notified_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Ultimo avviso di scadenza superata."),
                    created_by_user_id = table.Column<Guid>(type: "uuid", nullable: true, comment: "public_id di identity.access_users, copiato — nessuna FK cross-schema."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga."),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Eliminato dal gestore.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payment_due_reminders", x => x.id);
                    table.CheckConstraint("ck_payment_due_reminders_amount", "amount > 0");
                    table.CheckConstraint("ck_payment_due_reminders_repeat", "repeat_every_days IS NULL OR repeat_every_days > 0");
                },
                comment: "Scadenziario: promemoria liberi di importi da ricevere o da pagare, senza legami con prenotazioni e incassi.");

            migrationBuilder.CreateTable(
                name: "payment_settings",
                schema: "payment",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    property_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "public_id di catalog.properties, copiato — nessuna FK cross-schema."),
                    disabled_online_methods = table.Column<List<OnlineMethod>>(type: "payment.online_method[]", nullable: false, defaultValueSql: "'{}'", comment: "Metodi online che lo stabilimento non offre, fra quelli decisi da Summer Booking."),
                    consumption_vat_rate = table.Column<decimal>(type: "numeric(5,2)", nullable: false, defaultValue: 10m, comment: "Aliquota IVA % dei consumi mandati dalle casse esterne senza aliquota."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga."),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Ultima modifica della riga.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payment_payment_settings", x => x.id);
                    table.CheckConstraint("ck_payment_payment_settings_vat", "consumption_vat_rate >= 0 AND consumption_vat_rate <= 100");
                },
                comment: "Impostazioni dei pagamenti dello stabilimento: metodi online spenti e aliquota IVA dei consumi delle casse esterne.");

            migrationBuilder.CreateIndex(
                name: "uq_payment_wallet_transactions_resale_offer",
                schema: "payment",
                table: "wallet_transactions",
                columns: new[] { "wallet_id", "resale_offer_ref", "movement_type" },
                unique: true,
                filter: "resale_offer_ref IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "uq_payment_wallet_transactions_reverses",
                schema: "payment",
                table: "wallet_transactions",
                column: "reverses_transaction_id",
                unique: true,
                filter: "reverses_transaction_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "uq_payment_ledger_entries_replaces_entry",
                schema: "payment",
                table: "ledger_entries",
                column: "replaces_entry_id",
                unique: true,
                filter: "replaces_entry_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "uq_payment_gateway_commission_settings_property",
                schema: "payment",
                table: "gateway_commission_settings",
                column: "property_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_payment_due_reminders_property_due",
                schema: "payment",
                table: "due_reminders",
                columns: new[] { "property_id", "due_date" },
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_payment_due_reminders_unpaid_due",
                schema: "payment",
                table: "due_reminders",
                column: "due_date",
                filter: "deleted_at IS NULL AND status = 'unpaid'");

            migrationBuilder.CreateIndex(
                name: "uq_payment_due_reminders_public_id",
                schema: "payment",
                table: "due_reminders",
                column: "public_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_payment_payment_settings_property",
                schema: "payment",
                table: "payment_settings",
                column: "property_id",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "fk_payment_ledger_entries_replaces_entry",
                schema: "payment",
                table: "ledger_entries",
                column: "replaces_entry_id",
                principalSchema: "payment",
                principalTable: "ledger_entries",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_payment_ledger_entries_replaces_entry",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropTable(
                name: "due_reminders",
                schema: "payment");

            migrationBuilder.DropTable(
                name: "payment_settings",
                schema: "payment");

            migrationBuilder.DropIndex(
                name: "uq_payment_wallet_transactions_resale_offer",
                schema: "payment",
                table: "wallet_transactions");

            migrationBuilder.DropIndex(
                name: "uq_payment_wallet_transactions_reverses",
                schema: "payment",
                table: "wallet_transactions");

            migrationBuilder.DropIndex(
                name: "uq_payment_ledger_entries_replaces_entry",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropIndex(
                name: "uq_payment_gateway_commission_settings_property",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "booking_number_snapshot",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "note",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "replaces_entry_id",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "spot_labels_snapshot",
                schema: "payment",
                table: "ledger_entries");

            migrationBuilder.DropColumn(
                name: "beach_iframe_exempt",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "beach_iframe_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "beach_iframe_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "beach_site_exempt",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "beach_site_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "beach_site_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "payment_link_exempt",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "payment_link_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "payment_link_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "services_iframe_exempt",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "services_iframe_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "services_iframe_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "services_site_exempt",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "services_site_fixed_fee",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.DropColumn(
                name: "services_site_rate",
                schema: "payment",
                table: "gateway_commission_settings");

            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded")
                .Annotation("Npgsql:Enum:payment.commission_exemption", "none,iframe_only,always")
                .Annotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .Annotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .Annotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment")
                .Annotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .Annotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split")
                .Annotation("Npgsql:Enum:payment.online_payment_type", "pay_now,advance_balance,pay_at_property")
                .Annotation("Npgsql:Enum:payment.payment_mode", "cash,credit_card,bank_transfer,other")
                .Annotation("Npgsql:Enum:payment.payment_request_origin", "booking_detail,booking_creation,unknown")
                .Annotation("Npgsql:Enum:payment.payment_request_status", "pending,paid,canceled,expired,failed")
                .Annotation("Npgsql:Enum:payment.pos_charge_status", "recorded,voided")
                .Annotation("Npgsql:Enum:payment.pos_system", "ofsale,teamsystem")
                .Annotation("Npgsql:Enum:payment.refund_reason", "requested_by_customer,booking_canceled,duplicate,fraudulent,other")
                .Annotation("Npgsql:Enum:payment.refund_status", "pending,succeeded,failed,canceled")
                .Annotation("Npgsql:Enum:payment.sales_channel", "redirect_checkout,iframe")
                .Annotation("Npgsql:Enum:payment.transaction_subject", "reservation,service_reservation")
                .Annotation("Npgsql:Enum:payment.wallet_kind", "prepaid_card,resale_credit")
                .Annotation("Npgsql:Enum:payment.wallet_movement_source", "top_up,service_consumption,resale_credit_earned,reservation_settlement,reversal,adjustment,expiry")
                .Annotation("Npgsql:Enum:payment.wallet_movement_type", "credit,debit")
                .Annotation("Npgsql:Enum:payment.wallet_status", "active,blocked,closed")
                .Annotation("Npgsql:Enum:payment.webhook_processing_status", "received,processed,ignored,failed")
                .Annotation("Npgsql:Enum:payment.webhook_provider", "stripe")
                .OldAnnotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded")
                .OldAnnotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .OldAnnotation("Npgsql:Enum:payment.due_reminder_kind", "receivable,payable")
                .OldAnnotation("Npgsql:Enum:payment.due_reminder_status", "unpaid,paid")
                .OldAnnotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .OldAnnotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment,top_up")
                .OldAnnotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .OldAnnotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split")
                .OldAnnotation("Npgsql:Enum:payment.online_method", "card,apple_pay,google_pay,paypal,klarna,satispay")
                .OldAnnotation("Npgsql:Enum:payment.online_payment_type", "pay_now,advance_balance,pay_at_property")
                .OldAnnotation("Npgsql:Enum:payment.payment_mode", "cash,credit_card,bank_transfer,other,prepaid_card,online_card,paypal,klarna,satispay")
                .OldAnnotation("Npgsql:Enum:payment.payment_request_origin", "booking_detail,booking_creation,unknown")
                .OldAnnotation("Npgsql:Enum:payment.payment_request_status", "pending,paid,canceled,expired,failed")
                .OldAnnotation("Npgsql:Enum:payment.pos_charge_status", "recorded,voided")
                .OldAnnotation("Npgsql:Enum:payment.pos_system", "ofsale,teamsystem")
                .OldAnnotation("Npgsql:Enum:payment.refund_reason", "requested_by_customer,booking_canceled,duplicate,fraudulent,other")
                .OldAnnotation("Npgsql:Enum:payment.refund_status", "pending,succeeded,failed,canceled")
                .OldAnnotation("Npgsql:Enum:payment.sales_channel", "redirect_checkout,iframe")
                .OldAnnotation("Npgsql:Enum:payment.transaction_subject", "reservation,service_reservation")
                .OldAnnotation("Npgsql:Enum:payment.wallet_kind", "prepaid_card,resale_credit")
                .OldAnnotation("Npgsql:Enum:payment.wallet_movement_source", "top_up,service_consumption,resale_credit_earned,reservation_settlement,reversal,adjustment,expiry")
                .OldAnnotation("Npgsql:Enum:payment.wallet_movement_type", "credit,debit")
                .OldAnnotation("Npgsql:Enum:payment.wallet_status", "active,blocked,closed")
                .OldAnnotation("Npgsql:Enum:payment.webhook_processing_status", "received,processed,ignored,failed")
                .OldAnnotation("Npgsql:Enum:payment.webhook_provider", "stripe");

            migrationBuilder.AlterTable(
                name: "gateway_commission_settings",
                schema: "payment",
                comment: "Tasso di commissione trattenuto dalla piattaforma sugli incassi online, per stabilimento e canale.",
                oldComment: "Commissione di Summer Booking sui pagamenti online, per stabilimento e canale: percentuale più fisso, oppure esente.");

            migrationBuilder.AddColumn<int>(
                name: "exemption",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "payment.commission_exemption",
                nullable: false,
                defaultValueSql: "'none'",
                comment: "Motivo di esenzione dalla commissione, esclusivo per stabilimento.");

            migrationBuilder.AddColumn<decimal>(
                name: "fixed_fee_amount",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0.50m,
                comment: "Fee fissa in euro aggiunta alla commissione percentuale su ogni transazione online.");

            migrationBuilder.AddColumn<decimal>(
                name: "iframe_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta sulle prenotazioni concluse nel widget iframe su sito terzo.");

            migrationBuilder.AddColumn<decimal>(
                name: "online_rate",
                schema: "payment",
                table: "gateway_commission_settings",
                type: "numeric(5,2)",
                nullable: false,
                defaultValue: 6.00m,
                comment: "Percentuale trattenuta sulle prenotazioni concluse sul sito pubblico (fuori iframe).");

            migrationBuilder.CreateIndex(
                name: "ix_wallet_transactions_reverses_transaction_id",
                schema: "payment",
                table: "wallet_transactions",
                column: "reverses_transaction_id");

            migrationBuilder.CreateIndex(
                name: "uq_payment_gateway_commission_settings_property",
                schema: "payment",
                table: "gateway_commission_settings",
                column: "property_id",
                unique: true);
        }
    }
}
