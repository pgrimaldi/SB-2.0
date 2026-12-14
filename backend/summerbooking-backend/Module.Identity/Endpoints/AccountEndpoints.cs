using BuildingBlocks.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Module.Identity.Application.Dtos;
using Module.Identity.Application.Services;

namespace Module.Identity.Endpoints;

/// <summary>Area personale dell'utente autenticato: profilo, password, preferenze, sessioni, preferiti.</summary>
internal static class AccountEndpoints
{
	public static void Map(RouteGroupBuilder api)
	{
		// Qualunque utente autenticato: si opera solo sul proprio account.
		// I 429 della password attuale e dei codici portano anche l'header Retry-After.
		var me = api.MapGroup("/me").WithTags("Identity - Me").RequireAuthorization().AddEndpointFilter(AuthEndpoints.RetryAfterHeader);

		me.MapGet("/", async (MeService service, HttpContext http, CancellationToken ct) =>
		{
			var account = await service.GetAsync(ct);
			VersionHeaders.SetETag(http.Response, account.Version);
			return Results.Ok(account);
		})
			.Produces<MeDto>();

		// PUT: il popup Account si invia intero, con la versione letta in If-Match. Il controllo dell'header lo fa il servizio,
		// dopo quelli dell'impersonazione e dei campi. 202 quando cambia l'email e manca il codice: niente salvato.
		me.MapPut("/", async (UpdateMeRequest request, MeService service, HttpContext http, CancellationToken ct) =>
		{
			var result = await service.UpdateAsync(request, VersionHeaders.OptionalIfMatch(http.Request), RefreshCookie.Read(http), ct);
			if (result.EmailCodeRequired is { } required)
				return Results.Json(required, statusCode: StatusCodes.Status202Accepted);

			var account = result.Me!;
			if (result.Session is { } session)
				RefreshCookie.Write(http, session);
			VersionHeaders.SetETag(http.Response, account.Version);
			return Results.Ok(account);
		})
			.Produces<MeDto>()
			.Produces<EmailCodeRequiredResponse>(StatusCodes.Status202Accepted);

		// POST: comando con effetti oltre al dato (chiude le altre sessioni e ne apre una nuova), non ripetibile.
		me.MapPost("/password", async (ChangePasswordRequest request, MeService service, HttpContext http, CancellationToken ct)
			=> AuthEndpoints.Session(http, await service.ChangePasswordAsync(request, RefreshCookie.Read(http), ct)));

		// PATCH: si inviano solo le preferenze da cambiare, null = invariata.
		me.MapPatch("/preferences", async (UpdatePreferencesRequest request, MeService service, HttpContext http, CancellationToken ct) =>
		{
			var account = await service.UpdatePreferencesAsync(request, ct);
			VersionHeaders.SetETag(http.Response, account.Version);
			return Results.Ok(account);
		});

		me.MapDelete("/", async ([FromBody] DeleteAccountRequest request, MeService service, HttpContext http, CancellationToken ct) =>
		{
			await service.DeleteAsync(request, ct);
			RefreshCookie.Delete(http);
			return Results.NoContent();
		});

		// POST: nuovo link di verifica all'email dell'account (solo clienti finali con l'indirizzo da verificare).
		me.MapPost("/email-verification", async (EmailVerificationService service, CancellationToken ct) =>
		{
			await service.ResendAsync(ct);
			return Results.NoContent();
		});

		me.MapGet("/sessions", async (MeService service, HttpContext http, CancellationToken ct)
			=> Results.Ok(await service.ListSessionsAsync(RefreshCookie.Read(http), ct)));

		me.MapDelete("/sessions/{sessionId:guid}", async (Guid sessionId, MeService service, CancellationToken ct) =>
		{
			await service.RevokeSessionAsync(sessionId, ct);
			return Results.NoContent();
		});

		var likes = me.MapGroup("/liked-bathhouses").WithTags("Identity - Preferiti");

		likes.MapGet("/", async (BathhouseLikeService service, CancellationToken ct, int page = 1, int pageSize = 20)
			=> Results.Ok(await service.ListAsync(page, pageSize, ct)));

		likes.MapPut("/{bathhouseId:guid}", async (Guid bathhouseId, BathhouseLikeService service, CancellationToken ct) =>
		{
			await service.LikeAsync(bathhouseId, ct);
			return Results.NoContent();
		});

		likes.MapDelete("/{bathhouseId:guid}", async (Guid bathhouseId, BathhouseLikeService service, CancellationToken ct) =>
		{
			await service.UnlikeAsync(bathhouseId, ct);
			return Results.NoContent();
		});
	}
}
