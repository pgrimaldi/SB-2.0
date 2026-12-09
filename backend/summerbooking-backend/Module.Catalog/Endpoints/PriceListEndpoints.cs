using BuildingBlocks.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Services;
using Shared.Dtos;
using Shared.Security;

namespace Module.Catalog.Endpoints;

/// <summary>Impostazioni › Listino: pacchetti, articoli aggiuntivi, «stagionale ridotto», importazione ed esportazione.</summary>
internal static class PriceListEndpoints
{
	public static void Map(RouteGroupBuilder api)
	{
		var read = Permissions.PolicyName(Permissions.CatalogRead);
		var write = Permissions.PolicyName(Permissions.CatalogPricing);

		var lists = api.MapGroup("/price-lists").WithTags("Catalog - Listino");

		lists.MapGet("/", async ([AsParameters] PriceListQuery query, PriceListsService service, CancellationToken ct) => Results.Ok(await service.ListAsync(query, ct)))
			.Produces<PagedResult<PriceListListItemDto>>()
			.RequireAuthorization(read);

		lists.MapGet("/lookup", async (string? kind, PriceListsService service, CancellationToken ct) => Results.Ok(await service.LookupAsync(kind, ct)))
			.Produces<IReadOnlyList<PriceListLookupDto>>()
			.RequireAuthorization(read);

		lists.MapGet("/export", async (string? format, PriceListTransferService service, CancellationToken ct) =>
		{
			var file = await service.ExportAsync(Format(format), ct);
			return Results.File(file.Content, file.ContentType, file.FileName);
		})
			.RequireAuthorization(write);

		lists.MapGet("/import-template", async (string? format, PriceListTransferService service, CancellationToken ct) =>
		{
			var file = await service.TemplateAsync(Format(format), ct);
			return Results.File(file.Content, file.ContentType, file.FileName);
		})
			.RequireAuthorization(write);

		lists.MapPost("/import", async (IFormFile file, PriceListTransferService service, CancellationToken ct) =>
		{
			await using var content = file.OpenReadStream();
			return Results.Ok(await service.ImportAsync(new UploadedFile(file.FileName, file.ContentType, file.Length, content), ct));
		})
			.Produces<PriceListImportResult>()
			.DisableAntiforgery()
			.RequireAuthorization(write);

		lists.MapGet("/{id:guid}", async (Guid id, PriceListsService service, CancellationToken ct) => Results.Ok(await service.GetAsync(id, ct)))
			.Produces<PriceListDto>()
			.RequireAuthorization(read);

		lists.MapPost("/", async (SavePriceListRequest request, PriceListsService service, CancellationToken ct) =>
		{
			var created = await service.CreateAsync(request, ct);
			return Results.Created($"/api/catalog/price-lists/{created.Id}", created);
		})
			.Produces<PriceListDto>(StatusCodes.Status201Created)
			.RequireAuthorization(write);

		lists.MapPut("/{id:guid}", async (Guid id, SavePriceListRequest request, PriceListsService service, CancellationToken ct)
			=> Results.Ok(await service.UpdateAsync(id, request, ct)))
			.Produces<PriceListDto>()
			.RequireAuthorization(write);

		lists.MapDelete("/{id:guid}", async (Guid id, PriceListsService service, CancellationToken ct) =>
		{
			await service.DeleteAsync(id, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(write);

		lists.MapPost("/bulk-delete", async (BulkIdsRequest request, PriceListsService service, CancellationToken ct) => Results.Ok(await service.DeleteManyAsync(request, ct)))
			.Produces<BulkResult>()
			.RequireAuthorization(write);

		lists.MapPost("/{id:guid}/duplicate", async (Guid id, PriceListsService service, CancellationToken ct) =>
		{
			var copy = await service.DuplicateAsync(id, ct);
			return Results.Created($"/api/catalog/price-lists/{copy.Id}", copy);
		})
			.Produces<PriceListDto>(StatusCodes.Status201Created)
			.RequireAuthorization(write);

		lists.MapPost("/bulk-duplicate", async (BulkIdsRequest request, PriceListsService service, CancellationToken ct) => Results.Ok(await service.DuplicateManyAsync(request, ct)))
			.Produces<BulkResult>()
			.RequireAuthorization(write);

		var reduced = api.MapGroup("/reduced-seasons").WithTags("Catalog - Listino");

		reduced.MapGet("/", async (ReducedSeasonsService service, CancellationToken ct) => Results.Ok(await service.ListAsync(ct)))
			.Produces<IReadOnlyList<ReducedSeasonDto>>()
			.RequireAuthorization(read);

		reduced.MapPost("/", async (SaveReducedSeasonRequest request, ReducedSeasonsService service, CancellationToken ct) =>
		{
			var created = await service.CreateAsync(request, ct);
			return Results.Created($"/api/catalog/reduced-seasons/{created.Id}", created);
		})
			.Produces<ReducedSeasonDto>(StatusCodes.Status201Created)
			.RequireAuthorization(write);

		reduced.MapPut("/{id:guid}", async (Guid id, SaveReducedSeasonRequest request, ReducedSeasonsService service, CancellationToken ct)
			=> Results.Ok(await service.UpdateAsync(id, request, ct)))
			.Produces<ReducedSeasonDto>()
			.RequireAuthorization(write);

		reduced.MapDelete("/{id:guid}", async (Guid id, ReducedSeasonsService service, CancellationToken ct) =>
		{
			await service.DeleteAsync(id, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(write);

		MapPanels(lists, read, write);
		api.MapGroup("/sectors").WithTags("Catalog - Settori e file").MapPost("/sector-area-combobox",
				async (PriceListPanelsService service, CancellationToken ct) => Results.Ok(await service.AreaComboboxAsync(ct)))
			.Produces<IReadOnlyList<ComboboxItem>>()
			.RequireAuthorization(read);
	}

	/// <summary>Le API della pagina Listino: tabelle, pannelli, eliminazioni e duplicazioni.</summary>
	private static void MapPanels(RouteGroupBuilder lists, string read, string write)
	{
		lists.MapPost("/packages-list", async (TableQuery query, PriceListPanelsService service, CancellationToken ct)
			=> Results.Ok(await service.PackagesTableAsync(query, ct))).Produces<TablePage<PackageRowDto>>().RequireAuthorization(read);
		lists.MapPost("/additional-services-articles-list", async (TableQuery query, PriceListPanelsService service, CancellationToken ct)
			=> Results.Ok(await service.AdditionalItemsTableAsync(query, ct))).Produces<TablePage<AdditionalItemRowDto>>().RequireAuthorization(read);
		lists.MapPost("/package-combobox", async (PriceListPanelsService service, CancellationToken ct)
			=> Results.Ok(await service.PackageComboboxAsync(ct))).Produces<IReadOnlyList<ComboboxItem>>().RequireAuthorization(read);
		lists.MapGet("/get-package-articles", async (PriceListPanelsService service, CancellationToken ct)
			=> Results.Ok(await service.PackageArticlesAsync(ct))).Produces<IReadOnlyList<PackageArticleDto>>().RequireAuthorization(read);

		lists.MapPost("/delete-package-item", async (PackageIdsRequest request, PriceListPanelsService service, CancellationToken ct) =>
		{
			await service.DeletePackagesAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		lists.MapPost("/duplicate-package-item", async (PackageIdsRequest request, PriceListPanelsService service, CancellationToken ct) =>
		{
			await service.DuplicatePackagesAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		lists.MapPost("/delete-additional-services-article-item", async (AdditionalItemIdsRequest request, PriceListPanelsService service, CancellationToken ct) =>
		{
			await service.DeleteAdditionalItemsAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		lists.MapPost("/duplicate-additional-services-article-item", async (AdditionalItemIdsRequest request, PriceListPanelsService service, CancellationToken ct) =>
		{
			await service.DuplicateAdditionalItemsAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);

		lists.MapPost("/create-package", async (SavePackageRequest request, PriceListPanelsService service, CancellationToken ct) =>
		{
			await service.CreatePackageAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		lists.MapGet("/get-package", async (string? idPackage, HttpContext http, PriceListPanelsService service, CancellationToken ct) =>
		{
			var package = await service.GetPackageAsync(idPackage, ct);
			VersionHeaders.SetETag(http.Response, package.Version);
			return Results.Ok(package);
		}).Produces<PackageDto>().RequireAuthorization(read);
		lists.MapPost("/update-package", async (SavePackageRequest request, HttpContext http, PriceListPanelsService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			VersionHeaders.SetETag(http.Response, await service.UpdatePackageAsync(request, expected, ct));
			return Results.NoContent();
		}).RequireAuthorization(write);

		lists.MapPost("/create-additional-services-article-item", async (SaveAdditionalItemRequest request, PriceListPanelsService service, CancellationToken ct) =>
		{
			await service.CreateAdditionalItemAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		lists.MapGet("/get-additional-services-article-item", async (string? idAdditionalItem, HttpContext http, PriceListPanelsService service, CancellationToken ct) =>
		{
			var item = await service.GetAdditionalItemAsync(idAdditionalItem, ct);
			VersionHeaders.SetETag(http.Response, item.Version);
			return Results.Ok(item);
		}).Produces<AdditionalItemDto>().RequireAuthorization(read);
		lists.MapPost("/update-additional-services-article-item", async (SaveAdditionalItemRequest request, HttpContext http, PriceListPanelsService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			VersionHeaders.SetETag(http.Response, await service.UpdateAdditionalItemAsync(request, expected, ct));
			return Results.NoContent();
		}).RequireAuthorization(write);
	}

	private static TabularFormat Format(string? code) => code == "xlsx" ? TabularFormat.Xlsx : TabularFormat.Csv;
}
