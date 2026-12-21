using BuildingBlocks.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Services;
using Module.Payment.Domain;
using Module.Payment.Application.Validators;
using BuildingBlocks.Application.Validation;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Security;

namespace Module.Payment.Endpoints;

/// <summary>
/// Endpoint HTTP (Minimal API) del modulo Payment, sotto <c>/api/payment</c>. Registrati dal progetto Boot:
/// app.MapPaymentEndpoints(); Gli incassi di una prenotazione si registrano da Booking
/// (<c>POST /api/booking/reservations/{id}/payments</c>), che verifica la prenotazione; qui si leggono, si modificano e si
/// eliminano. Pagamenti online e Stripe in <see cref="OnlineEndpoints"/>.
/// </summary>
public static class Endpoints
{
	public const string GroupName = "payment";

	public static IEndpointRouteBuilder MapPaymentEndpoints(this IEndpointRouteBuilder app)
	{
		var api = app.MapGroup("/api/payment").WithGroupName(GroupName);
		// doppio invio di un incasso, una ricarica, un addebito, un link o un rimborso: con Idempotency-Key si fa una volta
		api.AddEndpointFilter<IdempotencyFilter<PaymentIdempotency>>();
		OnlineEndpoints.Map(api);
		MapEntries(api);
		MapTransactions(api);
		MapReminders(api);
		MapPrepaidCards(api);
		MapSettings(api);
		return app;
	}

	private static string Policy(string permission) => Permissions.PolicyName(permission);

	private static void MapEntries(RouteGroupBuilder api)
	{
		var group = api.MapGroup("").WithTags("Payment - Movimenti");

		group.MapGet("/reservations/{reservationId:guid}/entries", async (Guid reservationId, ICurrentUser user, ReservationPayments payments, CancellationToken ct)
			=> Results.Ok(await payments.ListVisibleAsync(PropertyOf(user), reservationId, ct)))
			.Produces<IReadOnlyList<LedgerEntryDto>>()
			.RequireAuthorization(Policy(Permissions.BookingsAmounts));

		// Eliminazione di un movimento: sparisce dagli elenchi e resta nel registro. La spunta «Pagato» si toglie da Booking
		// (DELETE /api/booking/reservations/{id}/mark-paid), che la tiene allineata.
		group.MapDelete("/entries/{id:guid}", async (Guid id, ICurrentUser user, ReservationPayments payments, CancellationToken ct) =>
		{
			await payments.VoidAsync(PropertyOf(user), id, null, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(Policy(Permissions.PaymentsVoid));

		group.MapPut("/entries/{id:guid}", async (Guid id, UpdateEntryRequest request, ReservationPayments payments, CancellationToken ct)
			=> Results.Ok(await payments.UpdateAsync(id, request, ct)))
			.Produces<LedgerEntryDto>()
			.RequireAuthorization(Policy(Permissions.PaymentsVoid));
	}

	private static void MapTransactions(RouteGroupBuilder api)
	{
		var group = api.MapGroup("").WithTags("Payment - Transazioni");

		group.MapPost("/transaction-list", async (TableQuery query, TransactionService service, CancellationToken ct)
			=> Results.Ok(await service.ListAsync(query, ct)))
			.Produces<TransactionPageDto>()
			.RequireAuthorization(Policy(Permissions.PaymentsRead));

		group.MapPost("/export-transaction-list", async (TransactionExportRequest request, TransactionService service, CancellationToken ct) =>
		{
			var file = await service.ExportAsync(request, ct);
			return Results.File(file.Content, file.ContentType, file.FileName);
		})
			.Produces(StatusCodes.Status200OK, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
			.RequireAuthorization(Policy(Permissions.PaymentsRead));

		group.MapPost("/transactions/bulk-delete", async (BulkIdsRequest request, BulkIdsValidator validator, ReservationPayments payments, CancellationToken ct) =>
		{
			validator.EnsureValid(request);
			return Results.Ok(await payments.VoidManyAsync(request.Ids, ct));
		})
			.Produces<BulkResult>()
			.RequireAuthorization(Policy(Permissions.PaymentsVoid));
	}

	private static void MapReminders(RouteGroupBuilder api)
	{
		var group = api.MapGroup("/reminders").WithTags("Payment - Scadenziario").RequireAuthorization(Policy(Permissions.PaymentsReminders));

		api.MapPost("/reminder-list", async (TableQuery query, ReminderService service, CancellationToken ct)
			=> Results.Ok(await service.ListAsync(query, ct)))
			.WithTags("Payment - Scadenziario")
			.Produces<ReminderPageDto>()
			.RequireAuthorization(Policy(Permissions.PaymentsReminders));

		group.MapGet("/{id:guid}", async (Guid id, HttpResponse response, ReminderService service, CancellationToken ct) =>
		{
			var reminder = await service.GetAsync(id, ct);
			VersionHeaders.SetETag(response, reminder.Version);
			return Results.Ok(reminder);
		})
			.Produces<ReminderDto>();

		group.MapPost("/", async (SaveReminderRequest request, HttpResponse response, ReminderService service, CancellationToken ct) =>
		{
			var reminder = await service.CreateAsync(request, ct);
			VersionHeaders.SetETag(response, reminder.Version);
			return Results.Created($"/api/payment/reminders/{reminder.Id}", reminder);
		})
			.Produces<ReminderDto>(StatusCodes.Status201Created);

		group.MapPut("/{id:guid}", async (Guid id, SaveReminderRequest request, HttpRequest http, ReminderService service, CancellationToken ct) =>
		{
			var result = await service.UpdateAsync(id, request, VersionHeaders.RequiredIfMatch(http), ct);
			VersionHeaders.SetETag(http.HttpContext.Response, result.Reminder.Version);
			return Results.Ok(result);
		})
			.Produces<ReminderStatusResultDto>();

		// Menu Pagato / Non pagato dell'elenco: If-Match facoltativo (l'elenco non sempre ha la versione).
		group.MapPut("/{id:guid}/status", async (Guid id, ReminderStatusRequest request, HttpRequest http, ReminderService service, CancellationToken ct) =>
		{
			var result = await service.SetStatusAsync(id, request, VersionHeaders.OptionalIfMatch(http), ct);
			VersionHeaders.SetETag(http.HttpContext.Response, result.Reminder.Version);
			return Results.Ok(result);
		})
			.Produces<ReminderStatusResultDto>();

		group.MapPost("/bulk-delete", async (BulkIdsRequest request, BulkIdsValidator validator, ReminderService service, CancellationToken ct) =>
		{
			validator.EnsureValid(request);
			return Results.Ok(await service.DeleteAsync(request.Ids, ct));
		})
			.Produces<BulkResult>();
	}

	private static void MapPrepaidCards(RouteGroupBuilder api)
	{
		var group = api.MapGroup("/prepaid-cards").WithTags("Payment - Tessere prepagate");

		api.MapPost("/prepaid-card-list", async (TableQuery query, PrepaidCardService service, CancellationToken ct)
			=> Results.Ok(await service.ListAsync(query, ct)))
			.WithTags("Payment - Tessere prepagate")
			.Produces<TablePage<PrepaidCardRowDto>>()
			.RequireAuthorization(Policy(Permissions.WalletUse));

		group.MapGet("/{id:guid}", async (Guid id, PrepaidCardService service, CancellationToken ct) => Results.Ok(await service.GetAsync(id, ct)))
			.Produces<PrepaidCardDto>()
			.RequireAuthorization(Policy(Permissions.WalletUse));

		// La tessera di un cliente, se ce l'ha: 204 se non ce l'ha.
		group.MapGet("/by-customer/{customerId:guid}", async (Guid customerId, PrepaidCardService service, CancellationToken ct)
			=> await service.FindByCustomerAsync(customerId, ct) is { } card ? Results.Ok(card) : Results.NoContent())
			.Produces<PrepaidCardDto>()
			.Produces(StatusCodes.Status204NoContent)
			.RequireAuthorization(Policy(Permissions.WalletUse));

		group.MapPost("/", async (OpenPrepaidCardRequest request, PrepaidCardService service, CancellationToken ct) =>
		{
			var card = await service.OpenAsync(request, ct);
			return Results.Created($"/api/payment/prepaid-cards/{card.Id}", card);
		})
			.Produces<PrepaidCardDto>(StatusCodes.Status201Created)
			.RequireAuthorization(Policy(Permissions.WalletManage));

		group.MapPost("/{id:guid}/top-ups", async (Guid id, TopUpRequest request, PrepaidCardService service, CancellationToken ct)
			=> Results.Ok(await service.TopUpAsync(id, request, ct)))
			.Produces<PrepaidCardDto>()
			.RequireAuthorization(Policy(Permissions.WalletUse));

		group.MapPost("/{id:guid}/charges", async (Guid id, ChargeRequest request, PrepaidCardService service, CancellationToken ct)
			=> Results.Ok(await service.ChargeAsync(id, request, ct)))
			.Produces<PrepaidCardDto>()
			.RequireAuthorization(Policy(Permissions.WalletUse));

		group.MapPost("/{id:guid}/movements/{movementId:guid}/reverse", async (Guid id, Guid movementId, PrepaidCardService service, CancellationToken ct)
			=> Results.Ok(await service.ReverseChargeAsync(id, movementId, ct)))
			.Produces<PrepaidCardDto>()
			.RequireAuthorization(Policy(Permissions.WalletUse));

		// Con credito residuo serve ?confirm=true: senza, 409 payment.prepaid_card_has_credit con il saldo.
		group.MapDelete("/{id:guid}", async (Guid id, bool? confirm, PrepaidCardService service, CancellationToken ct) =>
		{
			await service.DeleteAsync(id, new DeletePrepaidCardRequest(confirm ?? false), ct);
			return Results.NoContent();
		})
			.RequireAuthorization(Policy(Permissions.WalletManage));

		group.MapPost("/{id:guid}/send", async (Guid id, PrepaidCardService service, CancellationToken ct) =>
		{
			await service.SendAsync(id, ct);
			return Results.NoContent();
		})
			.RequireAuthorization(Policy(Permissions.WalletManage));

		// Area del cliente: le sue tessere in tutti gli stabilimenti.
		api.MapGet("/me/prepaid-cards", async (ICurrentUser user, PrepaidCardService service, CancellationToken ct)
			=> Results.Ok(await service.ListMineAsync(user.UserId ?? throw DomainException.Forbidden(PaymentErrors.PropertyRequired), ct)))
			.WithTags("Payment - Area cliente")
			.Produces<IReadOnlyList<MyPrepaidCardDto>>()
			.RequireAuthorization();
	}

	private static void MapSettings(RouteGroupBuilder api)
	{
		var group = api.MapGroup("/settings").WithTags("Payment - Impostazioni").RequireAuthorization(Policy(Permissions.PaymentsSettings));

		group.MapGet("/", async (HttpResponse response, PaymentSettingsService service, CancellationToken ct) =>
		{
			var settings = await service.GetAsync(ct);
			VersionHeaders.SetETag(response, settings.Version);
			return Results.Ok(settings);
		})
			.Produces<PaymentSettingsDto>();

		group.MapPut("/", async (SavePaymentSettingsRequest request, HttpRequest http, PaymentSettingsService service, CancellationToken ct) =>
		{
			var settings = await service.SaveAsync(request, VersionHeaders.RequiredIfMatch(http), ct);
			VersionHeaders.SetETag(http.HttpContext.Response, settings.Version);
			return Results.Ok(settings);
		})
			.Produces<PaymentSettingsDto>();

		var admin = api.MapGroup("/admin/properties/{propertyId:guid}/commission").WithTags("Payment - Systemadmin")
			.RequireAuthorization(Policy(Permissions.PlatformManage));

		admin.MapGet("/", async (Guid propertyId, HttpResponse response, PaymentSettingsService service, CancellationToken ct) =>
		{
			var commission = await service.GetCommissionAsync(propertyId, ct);
			VersionHeaders.SetETag(response, commission.Version);
			return Results.Ok(commission);
		})
			.Produces<CommissionSettingsDto>();

		admin.MapPut("/", async (Guid propertyId, SaveCommissionSettingsRequest request, HttpRequest http, PaymentSettingsService service, CancellationToken ct) =>
		{
			var commission = await service.SaveCommissionAsync(propertyId, request, VersionHeaders.RequiredIfMatch(http), ct);
			VersionHeaders.SetETag(http.HttpContext.Response, commission.Version);
			return Results.Ok(commission);
		})
			.Produces<CommissionSettingsDto>();
	}

	private static Guid PropertyOf(ICurrentUser user) => user.PropertyId ?? throw DomainException.Forbidden(PaymentErrors.PropertyRequired);
}
