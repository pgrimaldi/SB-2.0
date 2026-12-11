using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Module.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AccessRevocationThrottlesOnlineCustomers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:Enum:identity.auth_challenge_channel", "email,sms")
                .Annotation("Npgsql:Enum:identity.auth_challenge_invalidation", "superseded,too_many_attempts,manual,account_disabled")
                .Annotation("Npgsql:Enum:identity.auth_challenge_purpose", "second_factor_login,email_verification,password_reset,email_change_confirmation,invitation")
                .Annotation("Npgsql:Enum:identity.contract_acceptance_event", "accepted,revoked")
                .Annotation("Npgsql:Enum:identity.contract_document_status", "draft,published,retired")
                .Annotation("Npgsql:Enum:identity.customer_source", "contact_form,booking,service_reservation,card_transaction,import,online_booking")
                .Annotation("Npgsql:Enum:identity.login_method", "normal,google,facebook,apple")
                .Annotation("Npgsql:Enum:identity.notification_sound_scope", "management_booking,online_booking,management_service_booking,online_service_booking")
                .Annotation("Npgsql:Enum:identity.refresh_revoke_reason", "logout,password_changed,account_disabled,manual,reuse_detected,superseded")
                .Annotation("Npgsql:Enum:identity.second_factor_channel", "email,sms,totp")
                .Annotation("Npgsql:Enum:identity.storage_origin", "s3_us_east_2,s3_us_east_1,cloudfront,external")
                .Annotation("Npgsql:Enum:identity.subscription_period_close_reason", "renewed,expired,cancelled,superseded")
                .Annotation("Npgsql:Enum:identity.subscription_period_kind", "initial,renewal,migration,manual_adjustment")
                .Annotation("Npgsql:Enum:identity.subscription_status", "active,suspended,expired,cancelled")
                .Annotation("Npgsql:Enum:identity.subscription_term_type", "fixed_term,legacy_day_bank")
                .Annotation("Npgsql:Enum:identity.ui_language", "it,en,fr,es,de,zh,ar")
                .Annotation("Npgsql:PostgresExtension:citext", ",,")
                .OldAnnotation("Npgsql:Enum:identity.auth_challenge_channel", "email,sms")
                .OldAnnotation("Npgsql:Enum:identity.auth_challenge_invalidation", "superseded,too_many_attempts,manual,account_disabled")
                .OldAnnotation("Npgsql:Enum:identity.auth_challenge_purpose", "second_factor_login,email_verification,password_reset,email_change_confirmation,invitation")
                .OldAnnotation("Npgsql:Enum:identity.contract_acceptance_event", "accepted,revoked")
                .OldAnnotation("Npgsql:Enum:identity.contract_document_status", "draft,published,retired")
                .OldAnnotation("Npgsql:Enum:identity.customer_source", "contact_form,booking,service_reservation,card_transaction,import")
                .OldAnnotation("Npgsql:Enum:identity.login_method", "normal,google,facebook,apple")
                .OldAnnotation("Npgsql:Enum:identity.notification_sound_scope", "management_booking,online_booking,management_service_booking,online_service_booking")
                .OldAnnotation("Npgsql:Enum:identity.refresh_revoke_reason", "logout,password_changed,account_disabled,manual,reuse_detected,superseded")
                .OldAnnotation("Npgsql:Enum:identity.second_factor_channel", "email,sms,totp")
                .OldAnnotation("Npgsql:Enum:identity.storage_origin", "s3_us_east_2,s3_us_east_1,cloudfront,external")
                .OldAnnotation("Npgsql:Enum:identity.subscription_period_close_reason", "renewed,expired,cancelled,superseded")
                .OldAnnotation("Npgsql:Enum:identity.subscription_period_kind", "initial,renewal,migration,manual_adjustment")
                .OldAnnotation("Npgsql:Enum:identity.subscription_status", "active,suspended,expired,cancelled")
                .OldAnnotation("Npgsql:Enum:identity.subscription_term_type", "fixed_term,legacy_day_bank")
                .OldAnnotation("Npgsql:Enum:identity.ui_language", "it,en,fr,es,de,zh,ar")
                .OldAnnotation("Npgsql:PostgresExtension:citext", ",,");

            migrationBuilder.AddColumn<DateTime>(
                name: "access_tokens_revoked_at",
                schema: "identity",
                table: "access_users",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Gli access token emessi prima di questo istante sono rifiutati; valorizzato quando si chiudono tutte le sessioni.");

            migrationBuilder.CreateTable(
                name: "access_auth_throttles",
                schema: "identity",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    key = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false, comment: "Chiave del contatore: tipo e soggetto (es. utente+IP, utente, client partner)."),
                    failure_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0, comment: "Fallimenti contati dall'inizio della finestra corrente."),
                    last_failure_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, comment: "Ultimo fallimento: senza fallimenti per tutta la finestra il conteggio riparte."),
                    blocked_until = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, comment: "Fino a quando i tentativi con questa chiave sono rifiutati senza essere verificati."),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_identity_access_auth_throttles", x => x.id);
                },
                comment: "Contatori dei tentativi falliti (login per utente+IP e per utente, secondo fattore, client partner) con l'attesa imposta.");

            migrationBuilder.CreateIndex(
                name: "ix_identity_access_auth_throttles_last_failure_at",
                schema: "identity",
                table: "access_auth_throttles",
                column: "last_failure_at");

            migrationBuilder.CreateIndex(
                name: "uq_identity_access_auth_throttles_key",
                schema: "identity",
                table: "access_auth_throttles",
                column: "key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "access_auth_throttles",
                schema: "identity");

            migrationBuilder.DropColumn(
                name: "access_tokens_revoked_at",
                schema: "identity",
                table: "access_users");

            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:Enum:identity.auth_challenge_channel", "email,sms")
                .Annotation("Npgsql:Enum:identity.auth_challenge_invalidation", "superseded,too_many_attempts,manual,account_disabled")
                .Annotation("Npgsql:Enum:identity.auth_challenge_purpose", "second_factor_login,email_verification,password_reset,email_change_confirmation,invitation")
                .Annotation("Npgsql:Enum:identity.contract_acceptance_event", "accepted,revoked")
                .Annotation("Npgsql:Enum:identity.contract_document_status", "draft,published,retired")
                .Annotation("Npgsql:Enum:identity.customer_source", "contact_form,booking,service_reservation,card_transaction,import")
                .Annotation("Npgsql:Enum:identity.login_method", "normal,google,facebook,apple")
                .Annotation("Npgsql:Enum:identity.notification_sound_scope", "management_booking,online_booking,management_service_booking,online_service_booking")
                .Annotation("Npgsql:Enum:identity.refresh_revoke_reason", "logout,password_changed,account_disabled,manual,reuse_detected,superseded")
                .Annotation("Npgsql:Enum:identity.second_factor_channel", "email,sms,totp")
                .Annotation("Npgsql:Enum:identity.storage_origin", "s3_us_east_2,s3_us_east_1,cloudfront,external")
                .Annotation("Npgsql:Enum:identity.subscription_period_close_reason", "renewed,expired,cancelled,superseded")
                .Annotation("Npgsql:Enum:identity.subscription_period_kind", "initial,renewal,migration,manual_adjustment")
                .Annotation("Npgsql:Enum:identity.subscription_status", "active,suspended,expired,cancelled")
                .Annotation("Npgsql:Enum:identity.subscription_term_type", "fixed_term,legacy_day_bank")
                .Annotation("Npgsql:Enum:identity.ui_language", "it,en,fr,es,de,zh,ar")
                .Annotation("Npgsql:PostgresExtension:citext", ",,")
                .OldAnnotation("Npgsql:Enum:identity.auth_challenge_channel", "email,sms")
                .OldAnnotation("Npgsql:Enum:identity.auth_challenge_invalidation", "superseded,too_many_attempts,manual,account_disabled")
                .OldAnnotation("Npgsql:Enum:identity.auth_challenge_purpose", "second_factor_login,email_verification,password_reset,email_change_confirmation,invitation")
                .OldAnnotation("Npgsql:Enum:identity.contract_acceptance_event", "accepted,revoked")
                .OldAnnotation("Npgsql:Enum:identity.contract_document_status", "draft,published,retired")
                .OldAnnotation("Npgsql:Enum:identity.customer_source", "contact_form,booking,service_reservation,card_transaction,import,online_booking")
                .OldAnnotation("Npgsql:Enum:identity.login_method", "normal,google,facebook,apple")
                .OldAnnotation("Npgsql:Enum:identity.notification_sound_scope", "management_booking,online_booking,management_service_booking,online_service_booking")
                .OldAnnotation("Npgsql:Enum:identity.refresh_revoke_reason", "logout,password_changed,account_disabled,manual,reuse_detected,superseded")
                .OldAnnotation("Npgsql:Enum:identity.second_factor_channel", "email,sms,totp")
                .OldAnnotation("Npgsql:Enum:identity.storage_origin", "s3_us_east_2,s3_us_east_1,cloudfront,external")
                .OldAnnotation("Npgsql:Enum:identity.subscription_period_close_reason", "renewed,expired,cancelled,superseded")
                .OldAnnotation("Npgsql:Enum:identity.subscription_period_kind", "initial,renewal,migration,manual_adjustment")
                .OldAnnotation("Npgsql:Enum:identity.subscription_status", "active,suspended,expired,cancelled")
                .OldAnnotation("Npgsql:Enum:identity.subscription_term_type", "fixed_term,legacy_day_bank")
                .OldAnnotation("Npgsql:Enum:identity.ui_language", "it,en,fr,es,de,zh,ar")
                .OldAnnotation("Npgsql:PostgresExtension:citext", ",,");
        }
    }
}
