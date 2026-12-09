using BuildingBlocks.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Services;
using Module.Catalog.Domain.Enums;
using Shared.Dtos;
using Shared.Security;

namespace Module.Catalog.Endpoints;

/// <summary>
/// Impostazioni › Servizi: tabelle, eliminazioni e duplicazioni in blocco e pannelli (una tab alla volta) di servizi bar,
/// servizi, servizi orari, prezzi automatici e servizi tavoli.
/// </summary>
internal static class ServicePanelEndpoints
{
	public static void Map(RouteGroupBuilder api)
	{
		var read = Permissions.PolicyName(Permissions.CatalogRead);
		var write = Permissions.PolicyName(Permissions.CatalogSettings);

		var services = api.MapGroup("/services").WithTags("Catalog - Servizi");
		services.MapPost("/bar-service-list", async (TableQuery query, ServicePanelsService service, CancellationToken ct)
			=> Results.Ok(await service.BarTableAsync(query, ct))).Produces<TablePage<BarServiceRowDto>>().RequireAuthorization(read);
		services.MapPost("/standard-service-list", async (TableQuery query, ServicePanelsService service, CancellationToken ct)
			=> Results.Ok(await service.StandardTableAsync(query, ct))).Produces<TablePage<StandardServiceRowDto>>().RequireAuthorization(read);
		services.MapPost("/hourly-service-list", async (TableQuery query, ServicePanelsService service, CancellationToken ct)
			=> Results.Ok(await service.HourlyTableAsync(query, ct))).Produces<TablePage<HourlyServiceRowDto>>().RequireAuthorization(read);

		foreach (var (kind, name, idParam) in new[]
		{
			(ServiceSaleKind.Bar, "bar", "idBarService"),
			(ServiceSaleKind.Normal, "standard", "idStandardService"),
			(ServiceSaleKind.Hourly, "hourly", "idHourlyService"),
		})
		{
			services.MapPost($"/delete-{name}-service-item", async (ServicePanelIdsRequest request, ServicePanelsService service, CancellationToken ct) =>
			{
				await service.DeleteAllAsync(kind, request, ct);
				return Results.NoContent();
			}).RequireAuthorization(write);

			services.MapPost($"/duplicate-{name}-service-item", async (ServicePanelIdsRequest request, ServicePanelsService service, CancellationToken ct) =>
			{
				await service.DuplicateAllAsync(kind, request, ct);
				return Results.NoContent();
			}).RequireAuthorization(write);

			services.MapPost($"/create-{name}-service", async (SaveServicePanelRequest request, ServicePanelsService service, CancellationToken ct)
				=> Results.Created((string?)null, await service.CreateAsync(kind, request, ct)))
				.Produces<Guid>(StatusCodes.Status201Created).RequireAuthorization(write);

			services.MapGet($"/get-{name}-service-general-info", async (HttpContext http, ServicePanelsService service, CancellationToken ct) =>
			{
				var dto = await service.GetGeneralAsync(kind, http.Request.Query[idParam], ct);
				VersionHeaders.SetETag(http.Response, ServicePanelsService.VersionOf(dto));
				return Results.Ok(dto);
			}).RequireAuthorization(read);

			services.MapGet($"/get-{name}-service-prices", async (HttpContext http, ServicePanelsService service, CancellationToken ct) =>
			{
				var dto = await service.GetPricesAsync(kind, http.Request.Query[idParam], ct);
				VersionHeaders.SetETag(http.Response, dto.Version);
				return Results.Ok(dto);
			}).Produces<ServicePricesDto>().RequireAuthorization(read);

			services.MapGet($"/get-{name}-service-booking-options", async (HttpContext http, ServicePanelsService service, CancellationToken ct) =>
			{
				var dto = await service.GetBookingAsync(kind, http.Request.Query[idParam], ct);
				VersionHeaders.SetETag(http.Response, dto.Version);
				return Results.Ok(dto);
			}).Produces<ServiceBookingOptionsDto>().RequireAuthorization(read);

			services.MapPost($"/update-{name}-service-general", async (SaveServicePanelRequest request, HttpContext http, ServicePanelsService service, CancellationToken ct) =>
			{
				var expected = VersionHeaders.RequiredIfMatch(http.Request);
				VersionHeaders.SetETag(http.Response, await service.UpdateGeneralAsync(kind, request, expected, ct));
				return Results.NoContent();
			}).RequireAuthorization(write);

			services.MapPost($"/update-{name}-service-prices", async (SaveServicePanelRequest request, HttpContext http, ServicePanelsService service, CancellationToken ct) =>
			{
				var expected = VersionHeaders.RequiredIfMatch(http.Request);
				VersionHeaders.SetETag(http.Response, await service.UpdatePricesAsync(kind, request, expected, ct));
				return Results.NoContent();
			}).RequireAuthorization(write);

			services.MapPost($"/update-{name}-service-booking", async (SaveServicePanelRequest request, HttpContext http, ServicePanelsService service, CancellationToken ct) =>
			{
				var expected = VersionHeaders.RequiredIfMatch(http.Request);
				VersionHeaders.SetETag(http.Response, await service.UpdateBookingAsync(kind, request, expected, ct));
				return Results.NoContent();
			}).RequireAuthorization(write);
		}

		var automatic = api.MapGroup("/automatic-prices").WithTags("Catalog - Servizi");
		automatic.MapPost("/automatic-price-list", async (TableQuery query, AutomaticPricePanelsService service, CancellationToken ct)
			=> Results.Ok(await service.TableAsync(query, ct))).Produces<TablePage<AutomaticPriceRowDto>>().RequireAuthorization(read);
		automatic.MapGet("/get-automatic-price-services", async (AutomaticPricePanelsService service, CancellationToken ct)
			=> Results.Ok(await service.ServicesAsync(ct))).Produces<AutomaticPriceServicesDto>().RequireAuthorization(read);
		automatic.MapPost("/delete-automatic-price-item", async (ServicePanelIdsRequest request, AutomaticPricePanelsService service, CancellationToken ct) =>
		{
			await service.DeleteAllAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		automatic.MapPost("/duplicate-automatic-price-item", async (ServicePanelIdsRequest request, AutomaticPricePanelsService service, CancellationToken ct) =>
		{
			await service.DuplicateAllAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		automatic.MapPost("/create-automatic-price", async (SaveAutomaticPricePanelRequest request, AutomaticPricePanelsService service, CancellationToken ct)
			=> Results.Created((string?)null, await service.CreateAsync(request, ct))).Produces<Guid>(StatusCodes.Status201Created).RequireAuthorization(write);
		automatic.MapGet("/get-automatic-price-general-info", async (string? idAutomaticPrice, HttpContext http, AutomaticPricePanelsService service, CancellationToken ct) =>
		{
			var dto = await service.GetGeneralAsync(idAutomaticPrice, ct);
			VersionHeaders.SetETag(http.Response, dto.Version);
			return Results.Ok(dto);
		}).Produces<AutomaticPriceGeneralDto>().RequireAuthorization(read);
		automatic.MapGet("/get-automatic-price-prices-validity", async (string? idAutomaticPrice, HttpContext http, AutomaticPricePanelsService service, CancellationToken ct) =>
		{
			var dto = await service.GetValidityAsync(idAutomaticPrice, ct);
			VersionHeaders.SetETag(http.Response, dto.Version);
			return Results.Ok(dto);
		}).Produces<AutomaticPriceValidityDto>().RequireAuthorization(read);
		automatic.MapPost("/update-automatic-price-general", async (SaveAutomaticPricePanelRequest request, HttpContext http, AutomaticPricePanelsService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			VersionHeaders.SetETag(http.Response, await service.UpdateGeneralAsync(request, expected, ct));
			return Results.NoContent();
		}).RequireAuthorization(write);
		automatic.MapPost("/update-automatic-price-prices-validity", async (SaveAutomaticPricePanelRequest request, HttpContext http, AutomaticPricePanelsService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			VersionHeaders.SetETag(http.Response, await service.UpdateValidityAsync(request, expected, ct));
			return Results.NoContent();
		}).RequireAuthorization(write);
		automatic.MapDelete("/{id:guid}/image", async (Guid id, AutomaticPricePanelsService service, AutomaticPricesService prices, CancellationToken ct)
			=> Results.Ok(await service.RemoveImageAsync(id, prices, ct))).Produces<AutomaticPriceDto>().RequireAuthorization(write);

		var tables = api.MapGroup("/table-services").WithTags("Catalog - Servizi");
		tables.MapPost("/table-service-list", async (TableQuery query, TablePanelsService service, CancellationToken ct)
			=> Results.Ok(await service.TableAsync(query, ct))).Produces<TablePage<TableServiceRowDto>>().RequireAuthorization(read);
		tables.MapPost("/delete-table-service-item", async (ServicePanelIdsRequest request, TablePanelsService service, CancellationToken ct) =>
		{
			await service.DeleteAllAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		tables.MapPost("/duplicate-table-service-item", async (ServicePanelIdsRequest request, TablePanelsService service, CancellationToken ct) =>
		{
			await service.DuplicateAllAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		tables.MapPost("/create-table-service", async (SaveTableServicePanelRequest request, TablePanelsService service, CancellationToken ct) =>
		{
			await service.CreateAsync(request, ct);
			return Results.NoContent();
		}).RequireAuthorization(write);
		tables.MapGet("/get-table-service-general-info", async (string? idTableService, HttpContext http, TablePanelsService service, CancellationToken ct) =>
		{
			var dto = await service.GetGeneralAsync(idTableService, ct);
			VersionHeaders.SetETag(http.Response, dto.Version);
			return Results.Ok(dto);
		}).Produces<TableServiceGeneralDto>().RequireAuthorization(read);
		tables.MapGet("/get-table-service-availability-bookings", async (string? idTableService, HttpContext http, TablePanelsService service, CancellationToken ct) =>
		{
			var dto = await service.GetAvailabilityAsync(idTableService, ct);
			VersionHeaders.SetETag(http.Response, dto.Version);
			return Results.Ok(dto);
		}).Produces<TableServiceAvailabilityBookingsDto>().RequireAuthorization(read);
		tables.MapPost("/update-table-service-general", async (SaveTableServicePanelRequest request, HttpContext http, TablePanelsService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			VersionHeaders.SetETag(http.Response, await service.UpdateGeneralAsync(request, expected, ct));
			return Results.NoContent();
		}).RequireAuthorization(write);
		tables.MapPost("/update-table-service-availability-bookings", async (SaveTableServicePanelRequest request, HttpContext http, TablePanelsService service, CancellationToken ct) =>
		{
			var expected = VersionHeaders.RequiredIfMatch(http.Request);
			VersionHeaders.SetETag(http.Response, await service.UpdateAvailabilityAsync(request, expected, ct));
			return Results.NoContent();
		}).RequireAuthorization(write);

		api.MapGroup("/sectors").WithTags("Catalog - Settori e file").MapPost("/sector-combobox", async (SectorService service, CancellationToken ct)
			=> Results.Ok(await service.ComboboxAsync(ct))).Produces<IReadOnlyList<ComboboxItem>>().RequireAuthorization(read);
	}
}
