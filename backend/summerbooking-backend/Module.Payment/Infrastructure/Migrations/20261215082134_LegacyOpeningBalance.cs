using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Payment.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LegacyOpeningBalance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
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
                .Annotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split,opening_balance")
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

            migrationBuilder.AddColumn<string>(
                name: "stripe_legacy_reference",
                schema: "payment",
                table: "transaction_charges",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                comment: "Solo pagamenti migrati: riferimento Stripe che non e' un PaymentIntent (link plink_… o sessione cs_…); il rimborso di questi pagamenti si fa a mano.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "stripe_legacy_reference",
                schema: "payment",
                table: "transaction_charges");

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
                .OldAnnotation("Npgsql:Enum:payment.charge_routing", "destination,direct")
                .OldAnnotation("Npgsql:Enum:payment.charge_status", "pending,authorized,succeeded,failed,canceled,refunded,partially_refunded,card_saved")
                .OldAnnotation("Npgsql:Enum:payment.commission_channel", "beach_site,beach_iframe,services_site,services_iframe,payment_link")
                .OldAnnotation("Npgsql:Enum:payment.connect_onboarding_state", "pending,restricted,active,rejected,disabled")
                .OldAnnotation("Npgsql:Enum:payment.due_reminder_kind", "receivable,payable")
                .OldAnnotation("Npgsql:Enum:payment.due_reminder_status", "unpaid,paid")
                .OldAnnotation("Npgsql:Enum:payment.ledger_direction", "in,out")
                .OldAnnotation("Npgsql:Enum:payment.ledger_entry_type", "deposit,payment,expense,refund,adjustment,top_up")
                .OldAnnotation("Npgsql:Enum:payment.ledger_line_kind", "package,additional_item,service,agreement_voucher,surcharge,discount,unspecified")
                .OldAnnotation("Npgsql:Enum:payment.ledger_source", "manual,online_gateway,payment_link,pos_ofsale,pos_teamsystem,wallet,agreement,reservation_split,opening_balance")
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
        }
    }
}
