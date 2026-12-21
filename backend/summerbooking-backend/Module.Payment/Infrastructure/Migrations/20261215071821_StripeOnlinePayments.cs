using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Module.Payment.Domain.Enums;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class StripeOnlinePayments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_payment_gateway_connected_accounts_stripe_account",
                schema: "payment",
                table: "gateway_connected_accounts");

            migrationBuilder.DropIndex(
                name: "uq_payment_customer_gateway_profiles_customer_account",
                schema: "payment",
                table: "customer_gateway_profiles");

            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:Enum:payment.charge_routing", "destination,direct")
                .Annotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded,card_saved")
                .Annotation("Npgsql:Enum:payment.commission_channel", "beach_site,beach_iframe,services_site,services_iframe,payment_link")
                .Annotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .Annotation("Npgsql:Enum:payment.due_reminder_kind", "receivable,payable")
                .Annotation("Npgsql:Enum:payment.due_reminder_status", "unpaid,paid")
                .Annotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .Annotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment,top_up")
                .Annotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .Annotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split")
                .Annotation("Npgsql:Enum:payment.online_method", "card,apple_pay,google_pay,paypal,klarna,satispay")
                .Annotation("Npgsql:Enum:payment.online_payment_type", "pay_now,advance_balance,pay_at_property,payment_link,off_session_charge,confirmation_hold")
                .Annotation("Npgsql:Enum:payment.payment_mode", "cash,credit_card,bank_transfer,other,prepaid_card,online_card,paypal,klarna,satispay")
                .Annotation("Npgsql:Enum:payment.payment_request_origin", "booking_detail,booking_creation,unknown")
                .Annotation("Npgsql:Enum:payment.payment_request_purpose", "payment,guarantee")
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
                name: "transaction_charges",
                schema: "payment",
                comment: "Pagamento online su Stripe: un PaymentIntent (incasso o blocco dell'importo) o, per la carta a garanzia, la carta salvata in attesa del blocco. Il cliente paga amount + application_fee_amount; allo stabilimento va amount.",
                oldComment: "Livello gateway dell'incasso online: un PaymentIntent Stripe (o una registrazione paga-in-struttura).");

            migrationBuilder.AddColumn<string>(
                name: "account_id",
                schema: "payment",
                table: "webhook_events",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "Conto Stripe collegato da cui arriva l'evento (acct_…); NULL per gli eventi della piattaforma.");

            migrationBuilder.AddColumn<DateTime>(
                name: "next_attempt_at",
                schema: "payment",
                table: "webhook_events",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Prossimo tentativo dopo un errore; NULL a tentativi finiti (evento da esaminare a mano).");

            migrationBuilder.AddColumn<bool>(
                name: "is_external",
                schema: "payment",
                table: "transaction_refunds",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Fatto dalla dashboard di Stripe e importato dal webhook.");

            migrationBuilder.AddColumn<long>(
                name: "ledger_entry_id",
                schema: "payment",
                table: "transaction_refunds",
                type: "bigint",
                nullable: true,
                comment: "Uscita del registro scritta per il rimborso; stornata se il circuito lo rifiuta.");

            migrationBuilder.AddColumn<bool>(
                name: "refunds_commission",
                schema: "payment",
                table: "transaction_refunds",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Anche la commissione torna al cliente (solo pagamento in ritardo con la postazione già presa).");

            // xmin è una colonna di sistema: il token di concorrenza la legge, non va creata.

            migrationBuilder.AddColumn<decimal>(
                name: "amount",
                schema: "payment",
                table: "transaction_charges",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0m,
                comment: "Importo che spetta allo stabilimento, senza la commissione di Summer Booking.");

            migrationBuilder.AddColumn<string>(
                name: "booking_number_snapshot",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Numero della prenotazione, copiato da Booking.");

            migrationBuilder.AddColumn<DateTime>(
                name: "capture_before",
                schema: "payment",
                table: "transaction_charges",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Il blocco sulla carta vale fino a questo momento (capture_before di Stripe).");

            migrationBuilder.AddColumn<CommissionChannel>(
                name: "channel",
                schema: "payment",
                table: "transaction_charges",
                type: "payment.commission_channel",
                nullable: false,
                defaultValueSql: "'beach_site'::payment.commission_channel",
                comment: "Canale della commissione (spiaggia/servizi, sito/iframe, link).");

            migrationBuilder.AddColumn<Guid>(
                name: "customer_account_id",
                schema: "payment",
                table: "transaction_charges",
                type: "uuid",
                nullable: true,
                comment: "public_id dell'account del cliente registrato (identity), per le carte salvate; nessuna FK.");

            migrationBuilder.AddColumn<string>(
                name: "customer_email_snapshot",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(254)",
                maxLength: 254,
                nullable: true,
                comment: "Email del cliente per la ricevuta e le email del pagamento.");

            migrationBuilder.AddColumn<string>(
                name: "customer_name_snapshot",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                comment: "Nome del cliente, copiato per il riepilogo delle commissioni.");

            migrationBuilder.AddColumn<string>(
                name: "failure_code",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true,
                comment: "Codice del rifiuto della banca o di Stripe.");

            migrationBuilder.AddColumn<DateTime>(
                name: "hold_at",
                schema: "payment",
                table: "transaction_charges",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Carta a garanzia: quando bloccare l'importo (2 giorni prima dell'inizio).");

            migrationBuilder.AddColumn<bool>(
                name: "is_deposit",
                schema: "payment",
                table: "transaction_charges",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Acconto della prenotazione invece di saldo.");

            migrationBuilder.AddColumn<string>(
                name: "language",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(5)",
                maxLength: 5,
                nullable: true,
                comment: "Lingua del cliente per le email (codice di due lettere).");

            migrationBuilder.AddColumn<string>(
                name: "payment_method_type",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Metodo usato dal cliente come lo chiama Stripe: card, paypal, klarna, satispay.");

            migrationBuilder.AddColumn<string>(
                name: "property_city_snapshot",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true,
                comment: "Città dello stabilimento, copiata da Catalog.");

            migrationBuilder.AddColumn<string>(
                name: "property_name_snapshot",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                comment: "Nome dello stabilimento, copiato da Catalog per il riepilogo delle commissioni.");

            migrationBuilder.AddColumn<decimal>(
                name: "refunded_amount",
                schema: "payment",
                table: "transaction_charges",
                type: "numeric(12,2)",
                nullable: false,
                defaultValue: 0m,
                comment: "Totale restituito al cliente con i rimborsi accettati.");

            migrationBuilder.AddColumn<DateTime>(
                name: "release_at",
                schema: "payment",
                table: "transaction_charges",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Il blocco si libera dopo questo momento se il gestore non lo trattiene.");

            migrationBuilder.AddColumn<long>(
                name: "request_link_id",
                schema: "payment",
                table: "transaction_charges",
                type: "bigint",
                nullable: true,
                comment: "Link di pagamento da cui è partito il pagamento.");

            migrationBuilder.AddColumn<ChargeRouting>(
                name: "routing",
                schema: "payment",
                table: "transaction_charges",
                type: "payment.charge_routing",
                nullable: false,
                defaultValueSql: "'destination'::payment.charge_routing",
                comment: "destination = sulla piattaforma, girato allo stabilimento meno la commissione; direct = sul conto dello stabilimento, senza commissione (esente). Serve per rimborsare nel modo giusto.");

            migrationBuilder.AddColumn<string>(
                name: "spot_labels_snapshot",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true,
                comment: "Postazioni della prenotazione, copiate da Booking.");

            migrationBuilder.AddColumn<DateOnly>(
                name: "stay_from",
                schema: "payment",
                table: "transaction_charges",
                type: "date",
                nullable: true,
                comment: "Primo giorno della prenotazione.");

            migrationBuilder.AddColumn<DateOnly>(
                name: "stay_to",
                schema: "payment",
                table: "transaction_charges",
                type: "date",
                nullable: true,
                comment: "Ultimo giorno della prenotazione.");

            migrationBuilder.AddColumn<string>(
                name: "stripe_customer_id",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "Cliente Stripe della piattaforma che possiede la carta salvata.");

            migrationBuilder.AddColumn<string>(
                name: "stripe_payment_method_id",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "Carta salvata usata per il blocco della garanzia e per «Richiedi pagamento».");

            migrationBuilder.AddColumn<string>(
                name: "stripe_setup_intent_id",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "SetupIntent del salvataggio della carta a garanzia.");

            // xmin è una colonna di sistema: il token di concorrenza la legge, non va creata.

            migrationBuilder.AlterColumn<DateTime>(
                name: "deleted_at",
                schema: "payment",
                table: "request_links",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Tolto dall'elenco del gestore («Elimina» su un link pagato, annullato o scaduto); resta per la contabilità.",
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone",
                oldNullable: true,
                oldComment: "Esposto per uniformità: il fatto segue la transazione (retention 10 anni).");

            migrationBuilder.AddColumn<string>(
                name: "booking_number_snapshot",
                schema: "payment",
                table: "request_links",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                comment: "Numero della prenotazione, copiato da Booking per l'elenco «Richieste di pagamento».");

            migrationBuilder.AddColumn<string>(
                name: "customer_name_snapshot",
                schema: "payment",
                table: "request_links",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                comment: "Nome del cliente, copiato da Booking.");

            migrationBuilder.AddColumn<Guid>(
                name: "customer_public_id",
                schema: "payment",
                table: "request_links",
                type: "uuid",
                nullable: true,
                comment: "public_id del cliente dello stabilimento (identity), copiato — nessuna FK.");

            migrationBuilder.AddColumn<bool>(
                name: "is_deposit",
                schema: "payment",
                table: "request_links",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Chiede meno del residuo: il pagamento vale come acconto.");

            migrationBuilder.AddColumn<string>(
                name: "language",
                schema: "payment",
                table: "request_links",
                type: "character varying(5)",
                maxLength: 5,
                nullable: true,
                comment: "Lingua dell'email e della pagina di pagamento.");

            migrationBuilder.AddColumn<DateTime>(
                name: "last_sent_at",
                schema: "payment",
                table: "request_links",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Ultimo invio dell'email con il link.");

            migrationBuilder.AddColumn<PaymentRequestPurpose>(
                name: "purpose",
                schema: "payment",
                table: "request_links",
                type: "payment.payment_request_purpose",
                nullable: false,
                defaultValueSql: "'payment'::payment.payment_request_purpose",
                comment: "payment = pagare il residuo o una parte; guarantee = dare una nuova carta a garanzia (solo blocco).");

            migrationBuilder.AddColumn<string>(
                name: "recipient_email",
                schema: "payment",
                table: "request_links",
                type: "character varying(254)",
                maxLength: 254,
                nullable: true,
                comment: "Indirizzo a cui è stato mandato il link.");

            migrationBuilder.AddColumn<DateTime>(
                name: "reminder_sent_at",
                schema: "payment",
                table: "request_links",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Promemoria al cliente mandato prima della scadenza.");

            migrationBuilder.AddColumn<string>(
                name: "spot_labels_snapshot",
                schema: "payment",
                table: "request_links",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true,
                comment: "Postazioni della prenotazione, copiate da Booking.");

            migrationBuilder.AddColumn<DateOnly>(
                name: "stay_from",
                schema: "payment",
                table: "request_links",
                type: "date",
                nullable: true,
                comment: "Primo giorno della prenotazione.");

            migrationBuilder.AddColumn<DateOnly>(
                name: "stay_to",
                schema: "payment",
                table: "request_links",
                type: "date",
                nullable: true,
                comment: "Ultimo giorno della prenotazione.");

            // xmin è una colonna di sistema: il token di concorrenza la legge, non va creata.

            migrationBuilder.AddColumn<Guid>(
                name: "connected_by_user_id",
                schema: "payment",
                table: "gateway_connected_accounts",
                type: "uuid",
                nullable: true,
                comment: "Utente che ha collegato il conto.");

            migrationBuilder.AddColumn<Guid>(
                name: "owner_user_id",
                schema: "payment",
                table: "gateway_connected_accounts",
                type: "uuid",
                nullable: true,
                comment: "Titolare dello stabilimento al collegamento (identity): lo stesso conto Stripe si condivide solo fra stabilimenti dello stesso titolare.");

            migrationBuilder.AlterColumn<string>(
                name: "stripe_customer_id",
                schema: "payment",
                table: "customer_gateway_profiles",
                type: "character varying(255)",
                maxLength: 255,
                nullable: false,
                comment: "Id del Customer Stripe (cus_…) sulla piattaforma, identificativo esterno opaco.",
                oldClrType: typeof(string),
                oldType: "character varying(32)",
                oldMaxLength: 32,
                oldComment: "Id del Customer Stripe (cus_…) creato sul connected account, identificativo esterno opaco.");

            migrationBuilder.AlterColumn<Guid>(
                name: "customer_public_id",
                schema: "payment",
                table: "customer_gateway_profiles",
                type: "uuid",
                nullable: false,
                comment: "public_id dell'account del cliente registrato (identity), copiato — nessuna FK cross-schema; titolare del Customer Stripe della piattaforma, con le carte salvate valide per tutti gli stabilimenti.",
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldComment: "public_id di identity.customer_customers, copiato — nessuna FK cross-schema; cliente titolare del Customer Stripe.");

            migrationBuilder.AlterColumn<long>(
                name: "connected_account_id",
                schema: "payment",
                table: "customer_gateway_profiles",
                type: "bigint",
                nullable: true,
                comment: "Sempre NULL: il Customer Stripe e le carte salvate vivono sulla piattaforma.",
                oldClrType: typeof(long),
                oldType: "bigint",
                oldComment: "Connected account su cui vive il Customer Stripe (il cliente ha un cus_… per stabilimento).");

            migrationBuilder.CreateTable(
                name: "stripe_connect_states",
                schema: "payment",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    state = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false, comment: "Valore casuale restituito al front e rimandato da Stripe."),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "Utente che ha avviato il collegamento."),
                    property_id = table.Column<Guid>(type: "uuid", nullable: false, comment: "Stabilimento da collegare."),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, comment: "Oltre questo momento non vale più."),
                    used_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Usato: non vale più."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()", comment: "Creazione della riga.")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payment_stripe_connect_states", x => x.id);
                },
                comment: "Valori state del collegamento OAuth a Stripe: creati dal server, legati a utente e stabilimento, validi 10 minuti, una volta sola.");

            migrationBuilder.CreateIndex(
                name: "ix_transaction_refunds_ledger_entry_id",
                schema: "payment",
                table: "transaction_refunds",
                column: "ledger_entry_id");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_charges_commission_report",
                schema: "payment",
                table: "transaction_charges",
                columns: new[] { "created_at", "property_id" },
                filter: "status IN ('succeeded','partially_refunded','refunded')");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_charges_hold_due",
                schema: "payment",
                table: "transaction_charges",
                column: "hold_at",
                filter: "hold_at IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_charges_release_due",
                schema: "payment",
                table: "transaction_charges",
                column: "release_at",
                filter: "status = 'authorized'");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_charges_request_link",
                schema: "payment",
                table: "transaction_charges",
                column: "request_link_id");

            migrationBuilder.CreateIndex(
                name: "uq_payment_transaction_charges_setup_intent",
                schema: "payment",
                table: "transaction_charges",
                column: "stripe_setup_intent_id",
                unique: true,
                filter: "stripe_setup_intent_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_payment_request_links_property_list",
                schema: "payment",
                table: "request_links",
                columns: new[] { "property_id", "created_at" },
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_payment_gateway_connected_accounts_stripe_account",
                schema: "payment",
                table: "gateway_connected_accounts",
                column: "stripe_account_id",
                filter: "deleted_at IS NULL AND revoked_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_payment_customer_gateway_profiles_customer_platform",
                schema: "payment",
                table: "customer_gateway_profiles",
                column: "customer_public_id",
                unique: true,
                filter: "deleted_at IS NULL AND connected_account_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_payment_stripe_connect_states_expires",
                schema: "payment",
                table: "stripe_connect_states",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "uq_payment_stripe_connect_states_state",
                schema: "payment",
                table: "stripe_connect_states",
                column: "state",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "fk_payment_transaction_charges_request_link",
                schema: "payment",
                table: "transaction_charges",
                column: "request_link_id",
                principalSchema: "payment",
                principalTable: "request_links",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_payment_transaction_refunds_ledger_entry",
                schema: "payment",
                table: "transaction_refunds",
                column: "ledger_entry_id",
                principalSchema: "payment",
                principalTable: "ledger_entries",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_payment_transaction_charges_request_link",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropForeignKey(
                name: "fk_payment_transaction_refunds_ledger_entry",
                schema: "payment",
                table: "transaction_refunds");

            migrationBuilder.DropTable(
                name: "stripe_connect_states",
                schema: "payment");

            migrationBuilder.DropIndex(
                name: "ix_transaction_refunds_ledger_entry_id",
                schema: "payment",
                table: "transaction_refunds");

            migrationBuilder.DropIndex(
                name: "ix_payment_transaction_charges_commission_report",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropIndex(
                name: "ix_payment_transaction_charges_hold_due",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropIndex(
                name: "ix_payment_transaction_charges_release_due",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropIndex(
                name: "ix_payment_transaction_charges_request_link",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropIndex(
                name: "uq_payment_transaction_charges_setup_intent",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropIndex(
                name: "ix_payment_request_links_property_list",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropIndex(
                name: "ix_payment_gateway_connected_accounts_stripe_account",
                schema: "payment",
                table: "gateway_connected_accounts");

            migrationBuilder.DropIndex(
                name: "uq_payment_customer_gateway_profiles_customer_platform",
                schema: "payment",
                table: "customer_gateway_profiles");

            migrationBuilder.DropColumn(
                name: "account_id",
                schema: "payment",
                table: "webhook_events");

            migrationBuilder.DropColumn(
                name: "next_attempt_at",
                schema: "payment",
                table: "webhook_events");

            migrationBuilder.DropColumn(
                name: "is_external",
                schema: "payment",
                table: "transaction_refunds");

            migrationBuilder.DropColumn(
                name: "ledger_entry_id",
                schema: "payment",
                table: "transaction_refunds");

            migrationBuilder.DropColumn(
                name: "refunds_commission",
                schema: "payment",
                table: "transaction_refunds");


            migrationBuilder.DropColumn(
                name: "amount",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "booking_number_snapshot",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "capture_before",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "channel",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "customer_account_id",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "customer_email_snapshot",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "customer_name_snapshot",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "failure_code",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "hold_at",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "is_deposit",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "language",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "payment_method_type",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "property_city_snapshot",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "property_name_snapshot",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "refunded_amount",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "release_at",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "request_link_id",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "routing",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "spot_labels_snapshot",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "stay_from",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "stay_to",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "stripe_customer_id",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "stripe_payment_method_id",
                schema: "payment",
                table: "transaction_charges");

            migrationBuilder.DropColumn(
                name: "stripe_setup_intent_id",
                schema: "payment",
                table: "transaction_charges");


            migrationBuilder.DropColumn(
                name: "booking_number_snapshot",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "customer_name_snapshot",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "customer_public_id",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "is_deposit",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "language",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "last_sent_at",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "purpose",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "recipient_email",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "reminder_sent_at",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "spot_labels_snapshot",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "stay_from",
                schema: "payment",
                table: "request_links");

            migrationBuilder.DropColumn(
                name: "stay_to",
                schema: "payment",
                table: "request_links");


            migrationBuilder.DropColumn(
                name: "connected_by_user_id",
                schema: "payment",
                table: "gateway_connected_accounts");

            migrationBuilder.DropColumn(
                name: "owner_user_id",
                schema: "payment",
                table: "gateway_connected_accounts");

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
                .OldAnnotation("Npgsql:Enum:payment.charge_routing", "destination,direct")
                .OldAnnotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded,card_saved")
                .OldAnnotation("Npgsql:Enum:payment.commission_channel", "beach_site,beach_iframe,services_site,services_iframe,payment_link")
                .OldAnnotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .OldAnnotation("Npgsql:Enum:payment.due_reminder_kind", "receivable,payable")
                .OldAnnotation("Npgsql:Enum:payment.due_reminder_status", "unpaid,paid")
                .OldAnnotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .OldAnnotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment,top_up")
                .OldAnnotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .OldAnnotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split")
                .OldAnnotation("Npgsql:Enum:payment.online_method", "card,apple_pay,google_pay,paypal,klarna,satispay")
                .OldAnnotation("Npgsql:Enum:payment.online_payment_type", "pay_now,advance_balance,pay_at_property,payment_link,off_session_charge,confirmation_hold")
                .OldAnnotation("Npgsql:Enum:payment.payment_mode", "cash,credit_card,bank_transfer,other,prepaid_card,online_card,paypal,klarna,satispay")
                .OldAnnotation("Npgsql:Enum:payment.payment_request_origin", "booking_detail,booking_creation,unknown")
                .OldAnnotation("Npgsql:Enum:payment.payment_request_purpose", "payment,guarantee")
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
                name: "transaction_charges",
                schema: "payment",
                comment: "Livello gateway dell'incasso online: un PaymentIntent Stripe (o una registrazione paga-in-struttura).",
                oldComment: "Pagamento online su Stripe: un PaymentIntent (incasso o blocco dell'importo) o, per la carta a garanzia, la carta salvata in attesa del blocco. Il cliente paga amount + application_fee_amount; allo stabilimento va amount.");

            migrationBuilder.AlterColumn<DateTime>(
                name: "deleted_at",
                schema: "payment",
                table: "request_links",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Esposto per uniformità: il fatto segue la transazione (retention 10 anni).",
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone",
                oldNullable: true,
                oldComment: "Tolto dall'elenco del gestore («Elimina» su un link pagato, annullato o scaduto); resta per la contabilità.");

            migrationBuilder.AlterColumn<string>(
                name: "stripe_customer_id",
                schema: "payment",
                table: "customer_gateway_profiles",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                comment: "Id del Customer Stripe (cus_…) creato sul connected account, identificativo esterno opaco.",
                oldClrType: typeof(string),
                oldType: "character varying(255)",
                oldMaxLength: 255,
                oldComment: "Id del Customer Stripe (cus_…) sulla piattaforma, identificativo esterno opaco.");

            migrationBuilder.AlterColumn<Guid>(
                name: "customer_public_id",
                schema: "payment",
                table: "customer_gateway_profiles",
                type: "uuid",
                nullable: false,
                comment: "public_id di identity.customer_customers, copiato — nessuna FK cross-schema; cliente titolare del Customer Stripe.",
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldComment: "public_id dell'account del cliente registrato (identity), copiato — nessuna FK cross-schema; titolare del Customer Stripe della piattaforma, con le carte salvate valide per tutti gli stabilimenti.");

            migrationBuilder.AlterColumn<long>(
                name: "connected_account_id",
                schema: "payment",
                table: "customer_gateway_profiles",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                comment: "Connected account su cui vive il Customer Stripe (il cliente ha un cus_… per stabilimento).",
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true,
                oldComment: "Sempre NULL: il Customer Stripe e le carte salvate vivono sulla piattaforma.");

            migrationBuilder.CreateIndex(
                name: "uq_payment_gateway_connected_accounts_stripe_account",
                schema: "payment",
                table: "gateway_connected_accounts",
                column: "stripe_account_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_payment_customer_gateway_profiles_customer_account",
                schema: "payment",
                table: "customer_gateway_profiles",
                columns: new[] { "customer_public_id", "connected_account_id" },
                unique: true,
                filter: "deleted_at IS NULL");
        }
    }
}
