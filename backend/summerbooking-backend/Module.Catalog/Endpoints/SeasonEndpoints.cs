using BuildingBlocks.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Services;
using Shared.Dtos;
using Shared.Security;

namespace Module.Catalog.Endpoints;

/// <summary>Stagioni, periodi tariffari e settori dello stabilimento del token.</summary>
internal static class SeasonEndpoints
{
	public static void Map(RouteGroupBuilder api)
	{
		var read = Permissions.PolicyName(Permissions.CatalogRead);
		var write = Permissions.PolicyName(Permissions.CatalogSettings);

		var season = api.MapGroup("/season").WithTags("Catalog - Stagioni e periodi");

		season.MapGet("/", async (HttpContext http, SeasonService service, CancellationToken ct) =>
		{
			if (await service.GetAsync(ct) is not { } dto)
				return Results.NoContent();
			VersionHeaders.SetETag(http.Response, dto.Version);
			return Results.Ok(dto);
		})
			.Produces<SeasonDto>()
			.Produces(StatusCodes.Status204NoContent)
			.RequireAuthorization(read);

		// Senza stagione si crea senza If-Match; con la stagione If-Match è obbligatorio (lo controlla il servizio: 409).
		season.MapPut("/", async (SaveSeasonRequest request, HttpContext http, SeasonService service, CancellationToken ct) =>
		{
			var saved = await service.SaveAsync(request, VersionHeaders.OptionalIfMatch(http.Request), ct);
			VersionHeaders.SetETag(http.Response, saved.Version);
			return Results.Ok(saved);
		})
			.Produces<SeasonDto>()
			.RequireAuthorization(write);

		var periods = api.MapGroup("/tariff-periods").WithTags("Catalog - Stagioni e periodi");

		periods.MapGet("/", async (SeasonService service, CancellationToken ct) => Results.Ok(await service.ListPeriodsAsync(ct)))
			.Produces<IReadOnlyList<TariffPeriodDto>>()
			.RequireAuthorization(read);

		periods.MapPost("/", async (SaveTariffPeriodRequest request, SeasonService service, CancellationToken ct) =>
		{
			var period = await service.CreatePeriodAsync(request, ct);
			return Results.Created($"/api/catalog/tariff-periods/{period.Key}", period);
		})
			.Produces<TariffPeriodDto>(StatusCodes.Status201Created)
			.RequireAuthorization(write);

		periods.MapPut("/{key:int}", async (short key, SaveTariffPeriodRequest request, HttpContext http, SeasonService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			var period = await service.UpdatePeriodAsync(key, request, expected, ct);
			VersionHeaders.SetETag(http.Response, period.Version);
			return Results.Ok(period);
		})
			.Produces<TariffPeriodDto>()
			.RequireAuthorization(write);

		periods.MapPost("/bulk-delete-ranges", async (DeleteTariffPeriodRangesRequest request, SeasonService service, CancellationToken ct) =>
		{
			await service.DeleteRangesAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent)
			.RequireAuthorization(write);

		periods.MapDelete("/{key:int}", async (short key, SeasonService service, CancellationToken ct) =>
		{
			await service.DeletePeriodAsync(key, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(write);

		var next = api.MapGroup("/next-season/tariff-periods").WithTags("Catalog - Stagioni e periodi");

		next.MapGet("/", async (SeasonService service, CancellationToken ct) => Results.Ok(await service.ListNextPeriodsAsync(ct)))
			.Produces<IReadOnlyList<TariffPeriodDto>>()
			.RequireAuthorization(read);

		next.MapPost("/", async (SaveTariffPeriodRequest request, SeasonService service, CancellationToken ct) =>
		{
			var period = await service.CreateNextPeriodAsync(request, ct);
			return Results.Created($"/api/catalog/next-season/tariff-periods/{period.Key}", period);
		})
			.Produces<TariffPeriodDto>(StatusCodes.Status201Created)
			.RequireAuthorization(write);

		next.MapPut("/{key:int}", async (short key, SaveTariffPeriodRequest request, HttpContext http, SeasonService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			var period = await service.UpdateNextPeriodAsync(key, request, expected, ct);
			VersionHeaders.SetETag(http.Response, period.Version);
			return Results.Ok(period);
		})
			.Produces<TariffPeriodDto>()
			.RequireAuthorization(write);

		next.MapPost("/bulk-delete-ranges", async (DeleteTariffPeriodRangesRequest request, SeasonService service, CancellationToken ct) =>
		{
			await service.DeleteNextRangesAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent)
			.RequireAuthorization(write);

		next.MapDelete("/{key:int}", async (short key, SeasonService service, CancellationToken ct) =>
		{
			await service.DeleteNextPeriodAsync(key, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(write);

		var sectors = api.MapGroup("/sectors").WithTags("Catalog - Settori e file");

		sectors.MapGet("/", async (SectorService service, CancellationToken ct) => Results.Ok(await service.ListAsync(ct)))
			.Produces<IReadOnlyList<SectorDto>>()
			.RequireAuthorization(read);

		sectors.MapPost("/", async (SaveSectorRequest request, SectorService service, CancellationToken ct) =>
		{
			var sector = await service.CreateAsync(request, ct);
			return Results.Created($"/api/catalog/sectors/{sector.Id}", sector);
		})
			.Produces<SectorDto>(StatusCodes.Status201Created)
			.RequireAuthorization(write);

		sectors.MapPut("/{id:guid}", async (Guid id, SaveSectorRequest request, HttpContext http, SectorService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			var (sector, version) = await service.UpdateAsync(id, request, expected, ct);
			VersionHeaders.SetETag(http.Response, version);
			return Results.Ok(sector);
		})
			.Produces<SectorDto>()
			.RequireAuthorization(write);

		sectors.MapPost("/sectors-list", async (TableQuery query, SectorService service, CancellationToken ct)
			=> Results.Ok(await service.TableAsync(query, ct)))
			.Produces<TablePage<SectorRowDto>>()
			.RequireAuthorization(read);

		sectors.MapPost("/bulk-delete", async (SectorIdsRequest request, SectorService service, CancellationToken ct) =>
		{
			await service.DeleteAllAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent)
			.RequireAuthorization(write);

		sectors.MapPost("/bulk-duplicate", async (SectorIdsRequest request, SectorService service, CancellationToken ct) =>
		{
			await service.DuplicateAllAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent)
			.RequireAuthorization(write);

		sectors.MapDelete("/{id:guid}", async (Guid id, SectorService service, CancellationToken ct) =>
		{
			await service.DeleteAsync(id, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(write);
	}
}
