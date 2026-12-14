using BuildingBlocks.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Services;
using Shared.Dtos;
using Shared.Security;

namespace Module.Catalog.Endpoints;

/// <summary>Magazzino dello stabilimento del token.</summary>
internal static class InventoryEndpoints
{
	public static void Map(RouteGroupBuilder api)
	{
		api.MapGet("/inventory-articles", () => Results.Ok(InventoryService.Articles()))
			.WithTags("Catalog - Magazzino")
			.Produces<IReadOnlyList<InventoryArticleDto>>()
			.RequireAuthorization(Permissions.PolicyName(Permissions.InventoryRead));

		var read = api.MapGroup("/inventory-items").WithTags("Catalog - Magazzino")
			.RequireAuthorization(Permissions.PolicyName(Permissions.InventoryRead));

		read.MapGet("/", async ([AsParameters] InventoryItemListQuery query, InventoryService service, CancellationToken ct)
			=> Results.Ok(await service.ListAsync(query, ct)))
			.Produces<PagedResult<InventoryItemDto>>();

		read.MapGet("/lookup", async (InventoryService service, CancellationToken ct) => Results.Ok(await service.LookupAsync(ct)))
			.Produces<IReadOnlyList<InventoryItemLookupDto>>();

		read.MapGet("/{id:guid}", async (Guid id, HttpContext http, InventoryService service, CancellationToken ct) =>
		{
			var item = await service.GetAsync(id, ct);
			VersionHeaders.SetETag(http.Response, item.Version);
			return Results.Ok(item);
		})
			.Produces<InventoryItemDto>();

		read.MapPost("/inventory-items-list", async (TableQuery query, InventoryService service, CancellationToken ct)
			=> Results.Ok(await service.TableAsync(query, ct)))
			.Produces<TablePage<InventoryItemRowDto>>();

		read.MapPost("/warehouse-list", async (TableQuery query, InventoryService service, CancellationToken ct)
			=> Results.Ok(await service.WarehouseTableAsync(query, ct)))
			.Produces<TablePage<WarehouseRowDto>>();

		// Tendina anche del Listino: basta CatalogRead, non serve InventoryRead.
		api.MapPost("/inventory-items/article-combobox", async (InventoryService service, CancellationToken ct)
			=> Results.Ok(await service.ComboboxAsync(ct)))
			.WithTags("Catalog - Magazzino")
			.Produces<IReadOnlyList<ComboboxItem>>()
			.RequireAuthorization(Permissions.PolicyName(Permissions.CatalogRead));

		var write = api.MapGroup("/inventory-items").WithTags("Catalog - Magazzino")
			.RequireAuthorization(Permissions.PolicyName(Permissions.InventoryManage));

		write.MapPost("/", async (SaveInventoryItemRequest request, InventoryService service, CancellationToken ct) =>
		{
			var item = await service.CreateAsync(request, ct);
			return Results.Created($"/api/catalog/inventory-items/{item.Id}", item);
		})
			.Produces<InventoryItemDto>(StatusCodes.Status201Created);

		write.MapPut("/{id:guid}", async (Guid id, SaveInventoryItemRequest request, InventoryService service, CancellationToken ct)
			=> Results.Ok(await service.UpdateAsync(id, request, ct)))
			.Produces<InventoryItemDto>();

		write.MapDelete("/{id:guid}", async (Guid id, InventoryService service, CancellationToken ct) =>
		{
			await service.DeleteAsync(id, ct);
			return Results.NoContent();
		});

		write.MapPost("/bulk-delete", async (BulkIdsRequest request, InventoryService service, CancellationToken ct)
			=> Results.Ok(await service.DeleteManyAsync(request, ct)))
			.Produces<BulkResult>();

		write.MapPost("/add-warehouse-item", async (AddWarehouseItemRequest request, InventoryService service, CancellationToken ct) =>
		{
			await service.AddStockAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent);

		write.MapPut("/edit-warehouse-item/{id:guid}", async (
			Guid id, SaveInventoryItemRequest request, bool? force, HttpContext http, InventoryService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			var item = await service.EditAsync(id, request, expected, force == true, ct);
			VersionHeaders.SetETag(http.Response, item.Version);
			return Results.Ok(item);
		})
			.Produces<InventoryItemDto>();

		write.MapPost("/delete-warehouse-item", async (DeleteWarehouseItemsRequest request, InventoryService service, CancellationToken ct) =>
		{
			await service.DeleteAllAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent);

		write.MapPost("/duplicate-warehouse-item", async (DuplicateWarehouseItemsRequest request, InventoryService service, CancellationToken ct) =>
		{
			await service.DuplicateAllAsync(request, ct);
			return Results.NoContent();
		})
			.Produces(StatusCodes.Status204NoContent);
	}
}
