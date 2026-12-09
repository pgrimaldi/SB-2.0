using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class StaffPanelContactChannels : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "phone_country_code",
                schema: "identity",
                table: "access_users",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true,
                comment: "Prefisso telefonico internazionale (E.164) del numero di cellulare; NULL senza cellulare.",
                oldClrType: typeof(string),
                oldType: "character varying(8)",
                oldMaxLength: 8,
                oldNullable: true,
                oldDefaultValue: "+39",
                oldComment: "Prefisso telefonico internazionale (E.164) del numero di cellulare.");

            migrationBuilder.AddColumn<bool>(
                name: "email_is_contact",
                schema: "identity",
                table: "access_users",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "L'email è anche un contatto dello stabilimento (casella «Abilita» di Gestione utenti).");

            migrationBuilder.AddColumn<bool>(
                name: "phone_is_contact",
                schema: "identity",
                table: "access_users",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                comment: "Il cellulare è anche un contatto dello stabilimento (casella «Abilita» di Gestione utenti).");

            // Senza cellulare niente prefisso (prima il default +39 lo dava a tutti).
            migrationBuilder.Sql("UPDATE identity.access_users SET phone_country_code = NULL WHERE phone IS NULL AND phone_country_code IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "email_is_contact",
                schema: "identity",
                table: "access_users");

            migrationBuilder.DropColumn(
                name: "phone_is_contact",
                schema: "identity",
                table: "access_users");

            migrationBuilder.AlterColumn<string>(
                name: "phone_country_code",
                schema: "identity",
                table: "access_users",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true,
                defaultValue: "+39",
                comment: "Prefisso telefonico internazionale (E.164) del numero di cellulare.",
                oldClrType: typeof(string),
                oldType: "character varying(8)",
                oldMaxLength: 8,
                oldNullable: true,
                oldComment: "Prefisso telefonico internazionale (E.164) del numero di cellulare; NULL senza cellulare.");
        }
    }
}
