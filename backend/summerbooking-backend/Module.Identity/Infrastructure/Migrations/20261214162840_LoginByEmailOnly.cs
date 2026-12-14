using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Module.Identity.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LoginByEmailOnly : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "username",
                schema: "identity",
                table: "access_users");

            migrationBuilder.AlterColumn<string>(
                name: "email",
                schema: "identity",
                table: "access_users",
                type: "citext",
                maxLength: 255,
                nullable: false,
                comment: "Email di contatto e unico identificatore di login; unica fra gli account non cancellati.",
                oldClrType: typeof(string),
                oldType: "citext",
                oldMaxLength: 255,
                oldComment: "Email di contatto e identificatore primario di login.");

            migrationBuilder.CreateIndex(
                name: "uq_identity_access_users_email_alive",
                schema: "identity",
                table: "access_users",
                column: "email",
                unique: true,
                filter: "deleted_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "uq_identity_access_users_email_alive",
                schema: "identity",
                table: "access_users");

            migrationBuilder.AlterColumn<string>(
                name: "email",
                schema: "identity",
                table: "access_users",
                type: "citext",
                maxLength: 255,
                nullable: false,
                comment: "Email di contatto e identificatore primario di login.",
                oldClrType: typeof(string),
                oldType: "citext",
                oldMaxLength: 255,
                oldComment: "Email di contatto e unico identificatore di login; unica fra gli account non cancellati.");

            migrationBuilder.AddColumn<string>(
                name: "username",
                schema: "identity",
                table: "access_users",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true,
                comment: "Username alternativo per il login da cassa (solo staff); NULL per i consumer.");
        }
    }
}
