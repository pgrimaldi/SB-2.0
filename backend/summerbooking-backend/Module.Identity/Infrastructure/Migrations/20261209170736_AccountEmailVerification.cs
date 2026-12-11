using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AccountEmailVerification : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "email_verified_at",
                schema: "identity",
                table: "access_users",
                type: "timestamp with time zone",
                nullable: true,
                comment: "Verifica dell'indirizzo email (link, reset password o provider social); NULL = da verificare. Per gli account migrati vale la data di creazione.");

            // Gli account già presenti vengono dal vecchio sistema, che abbinava le schede per email: restano abbinati.
            migrationBuilder.Sql("UPDATE identity.access_users SET email_verified_at = created_at WHERE email_verified_at IS NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "email_verified_at",
                schema: "identity",
                table: "access_users");
        }
    }
}
