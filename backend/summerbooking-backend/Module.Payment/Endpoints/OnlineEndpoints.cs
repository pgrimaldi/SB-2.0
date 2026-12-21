using BuildingBlocks.Application.Validation;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Services;
using Module.Payment.Application.Validators;
using Module.Payment.Domain;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Security;

namespace Module.Payment.Endpoints;

/// <summary>
/// Endpoint dei pagamenti online: collegamento a Stripe, webhook, pagina di pagamento (pubblica), link di pagamento,
/// rimborsi da «Transazioni», carta a garanzia, carte salvate del cliente e riepilogo delle commissioni del systemadmin.
/// </summary>
internal static class OnlineEndpoints
{
	private static string Policy(string permission) => Permissions.PolicyName(permission);

	public static void Map(RouteGroupBuilder api)
	{
		MapStripe(api);
		MapPublic(api);
		MapLinks(api);
		MapManager(api);
		MapCustomer(api);
		MapAdmin(api);
	}

	private static void MapStripe(RouteGroupBuilder api)
	{
		var group = api.MapGroup("").WithTags("Payment - Stripe");

		// Conto Stripe collegato allo stabilimento: solo l'id, come stringa JSON; null se non c'è.
		group.MapGet("/get-stripe-information", async (ICurrentUser user, IConnectedAccountRepository accounts, CancellationToken ct)
				=> Results.Json(await accounts.FindActiveAccountIdAsync(user.PropertyId ?? throw DomainException.Forbidden(PaymentErrors.PropertyRequired), ct)))
			.Produces<string>()
			.RequireAuthorization(Policy(Permissions.CatalogSettings));

		group.MapPost("/stripe-connect-state", async (StripeConnectService service, CancellationToken ct) => Results.Ok(await service.CreateStateAsync(ct)))
			.Produces<StripeConnectStateDto>()
			.RequireAuthorization(Policy(Permissions.PaymentsStripe));

		group.MapPost("/connect-stripe", async (ConnectStripeRequest request, ConnectStripeValidator validator, StripeConnectService service, CancellationToken ct) =>
		{
			validator.EnsureValid(request);
			return Results.Json(await service.ConnectAsync(request, ct));
		})
			.Produces<string>()
			.RequireAuthorization(Policy(Permissions.PaymentsStripe));

		group.MapDelete("/stripe-account", async (StripeConnectService service, CancellationToken ct) =>
		{
			await service.DisconnectAsync(ct);
			return Results.NoContent();
		})
			.RequireAuthorization(Policy(Permissions.PaymentsStripe));

		// Eventi di Stripe (piattaforma e conti collegati): firma verificata sul corpo così com'è arrivato.
		group.MapPost("/webhooks/stripe", async (HttpRequest request, StripeWebhookService service, CancellationToken ct) =>
		{
			using var reader = new StreamReader(request.Body);
			var body = await reader.ReadToEndAsync(ct);
			return await service.ReceiveAsync(body, request.Headers["Stripe-Signature"].FirstOrDefault(), ct) ? Results.Ok() : Results.BadRequest();
		})
			.AllowAnonymous()
			.ExcludeFromDescription();
	}

	/// <summary>Pagina di pagamento del sito e dei link: senza login.</summary>
	private static void MapPublic(RouteGroupBuilder api)
	{
		var group = api.MapGroup("/public").WithTags("Payment - Pagamento online").AllowAnonymous();

		group.MapGet("/properties/{propertyId:guid}/commission", async (Guid propertyId, decimal amount, string? channel, bool? servicesOnly,
				OnlineCheckoutService service, CancellationToken ct)
			=> Results.Ok(await service.PreviewAsync(propertyId, channel, servicesOnly ?? false, amount, ct)))
			.Produces<CommissionPreviewDto>()
			.RequireRateLimiting(RateLimitPolicies.PublicApi);

		group.MapGet("/checkouts/{id:guid}", async (Guid id, OnlineCheckoutService service, CancellationToken ct) => Results.Ok(await service.StatusAsync(id, ct)))
			.Produces<CheckoutStatusDto>()
			.RequireRateLimiting(RateLimitPolicies.PublicApi);

		group.MapPost("/checkouts/{id:guid}/started", async (Guid id, OnlineCheckoutService service, CancellationToken ct) =>
		{
			await service.StartedAsync(id, ct);
			return Results.NoContent();
		})
			.RequireRateLimiting(RateLimitPolicies.OnlineBooking);

		group.MapGet("/links/{id:guid}", async (Guid id, PaymentLinkService service, CancellationToken ct) => Results.Ok(await service.GetPublicAsync(id, ct)))
			.Produces<PublicPaymentLinkDto>()
			.RequireRateLimiting(RateLimitPolicies.PublicApi);

		group.MapPost("/links/{id:guid}/checkout", async (Guid id, PaymentLinkService service, CancellationToken ct) => Results.Ok(await service.CheckoutAsync(id, ct)))
			.Produces<PublicCheckoutDto>()
			.RequireRateLimiting(RateLimitPolicies.OnlineBooking);
	}

	private static void MapLinks(RouteGroupBuilder api)
	{
		var group = api.MapGroup("").WithTags("Payment - Richieste di pagamento").RequireAuthorization(Policy(Permissions.PaymentsLinks));

		group.MapPost("/reservations/{reservationId:guid}/payment-links", async (Guid reservationId, CreatePaymentLinkRequest request, PaymentLinkService service,
				CancellationToken ct)
			=> Results.Ok(await service.CreateAsync(reservationId, request, ct)))
			.Produces<PaymentLinkDto>();

		group.MapPost("/payment-request-list", async (TableQuery query, PaymentLinkService service, CancellationToken ct) => Results.Ok(await service.ListAsync(query, ct)))
			.Produces<PaymentLinkPageDto>();

		group.MapPost("/payment-links/{id:guid}/resend", async (Guid id, ResendPaymentLinkRequest request, PaymentLinkService service, CancellationToken ct)
			=> Results.Ok(await service.ResendAsync(id, request, ct)))
			.Produces<PaymentLinkDto>();

		group.MapPost("/payment-links/bulk-delete", async (BulkIdsRequest request, BulkIdsValidator validator, PaymentLinkService service, CancellationToken ct) =>
		{
			validator.EnsureValid(request);
			return Results.Ok(await service.DeleteManyAsync(request.Ids, ct));
		})
			.Produces<BulkResult>();

		group.MapPost("/reservations/request-payment", async (RequestPaymentsRequest request, RequestPaymentsValidator validator, GuaranteeService service,
				CancellationToken ct) =>
		{
			validator.EnsureValid(request);
			return Results.Ok(await service.RequestPaymentsAsync(request, ct));
		})
			.Produces<IReadOnlyList<RequestPaymentResultDto>>();

		group.MapPost("/reservations/{id:guid}/table-deposits/retain", async (Guid id, RetainTableDepositsRequest request, GuaranteeService service,
				CancellationToken ct)
			=> Results.Ok(await service.RetainTableDepositsAsync(id, request, ct)))
			.Produces<IReadOnlyList<RequestPaymentResultDto>>();
	}

	private static void MapManager(RouteGroupBuilder api)
	{
		var group = api.MapGroup("").WithTags("Payment - Pagamenti online");

		group.MapGet("/reservations/{reservationId:guid}/online-payments", async (Guid reservationId, GuaranteeService service, CancellationToken ct)
			=> Results.Ok(await service.ListAsync(reservationId, ct)))
			.Produces<IReadOnlyList<OnlineChargeDto>>()
			.RequireAuthorization(Policy(Permissions.PaymentsRead));

		group.MapPost("/entries/{id:guid}/refund", async (Guid id, RefundEntryRequest request, ReservationPayments payments, CancellationToken ct)
			=> Results.Ok(await payments.RefundEntryAsync(id, request, ct)))
			.Produces<RefundResultDto>()
			.RequireAuthorization(Policy(Permissions.PaymentsRefund));
	}

	/// <summary>Area del cliente registrato: le sue carte salvate.</summary>
	private static void MapCustomer(RouteGroupBuilder api)
	{
		var group = api.MapGroup("/me/cards").WithTags("Payment - Area cliente").RequireAuthorization();

		group.MapGet("/", async (SavedCardService service, CancellationToken ct) => Results.Ok(await service.ListMineAsync(ct)))
			.Produces<IReadOnlyList<SavedCardDto>>();

		group.MapDelete("/{cardId}", async (string cardId, SavedCardService service, CancellationToken ct) =>
		{
			await service.DeleteMineAsync(cardId, ct);
			return Results.NoContent();
		});
	}

	private static void MapAdmin(RouteGroupBuilder api)
		=> api.MapPost("/admin/commission-list", async (TableQuery query, CommissionReportService service, CancellationToken ct)
				=> Results.Ok(await service.ListAsync(query, ct)))
			.WithTags("Payment - Systemadmin")
			.Produces<CommissionPageDto>()
			.RequireAuthorization(Policy(Permissions.PlatformManage));
}
