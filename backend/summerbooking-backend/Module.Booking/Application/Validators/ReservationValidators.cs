using Module.Booking.Domain;
using BuildingBlocks.Application.Validation;
using FluentValidation;
using Module.Booking.Application.Dtos;
using Shared.Contracts.Errors;
using Shared.Dtos;

namespace Module.Booking.Application.Validators;

public static class BookingRules
{
	public const int MaxDays = 366;
	public const int MaxSpots = 50;
	public const int MaxGuests = 50;
	public const int MaxTags = 20;
	public const int MaxPlannerDays = 62;
	public const int NameMaxLength = 200;
	public const int TrashRestoreDays = 30;
	/// <summary>Postazioni o tratti di una riserva in una richiesta.</summary>
	public const int MaxHoldItems = 300;
	/// <summary>Righe massime del file della pagina Prenotazioni: oltre si chiede di restringere ricerca o periodo.</summary>
	public const int ExportMaxRows = 20_000;
	public static readonly IReadOnlySet<string> DayParts = Shared.Contracts.Catalog.DayParts.All;
	public static readonly IReadOnlySet<string> AdjustmentTypes = new HashSet<string> { "percentage", "amount" };
	public static readonly IReadOnlySet<string> PaymentModes = Shared.Contracts.Payment.PaymentModeCodes.Manual;

	/// <summary>Lunghezza massima della nota di un incasso.</summary>
	public const int PaymentNoteMaxLength = 500;
	public static readonly IReadOnlySet<string> PaymentStatuses = Domain.PaymentStatuses.All;
	public static readonly IReadOnlySet<int> PageSizes = new HashSet<int> { 10, 20, 25, 50, 100, 200, 300 };
	public static readonly IReadOnlySet<string> SortFields = new HashSet<string> { "from", "bookingNumber", "total", "balanceDue", "createdAt", "deletedAt" };

	/// <summary>Argomenti di <c>validation.max_items</c>: il frontend mostra il tetto.</summary>
	public static Dictionary<string, object?> MaxItemsArgs(int max) => new() { ["max"] = max };
}

public sealed class SaveReservationValidator : AbstractValidator<SaveReservationRequest>
{
	public SaveReservationValidator()
	{
		RuleFor(x => x).Must(x => x.To >= x.From && x.To.DayNumber - x.From.DayNumber < BookingRules.MaxDays)
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
		RuleFor(x => x.DayPart).Must(p => p is null || BookingRules.DayParts.Contains(p)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Spots).NotNull().Must(s => s.Count > 0).When(x => x.Services is not { Count: > 0 } && x.Tables is not { Count: > 0 })
			.WithErrorCode(ValidationErrorCodes.Required);
		RuleFor(x => x.Spots).Must(s => s is null || s.Count <= BookingRules.MaxSpots).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Services).Must(s => s is null || s.Count <= 200).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Services).ChildRules(s =>
		{
			s.RuleFor(v => v.Quantity).InclusiveBetween((short)1, (short)500);
			s.RuleFor(v => v.Variant).MaximumLength(100);
			s.RuleFor(v => v.ManualPrice).InclusiveBetween(0m, 1_000_000m).When(v => v.ManualPrice is not null);
			s.RuleFor(v => v).Must(v => v.TimeSlotId is null == v.StartTime is null).WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("startTime");
		});
		RuleFor(x => x.Tables).Must(t => t is null || t.Count <= 50).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Tables).ChildRules(t =>
		{
			t.RuleFor(v => v.Covers).InclusiveBetween((short)1, (short)500);
			t.RuleFor(v => v.TableSeats).Must(s => s is null || (s.Count <= 20 && s.All(n => n > 0))).WithErrorCode(ValidationErrorCodes.Invalid);
		});
		RuleFor(x => x).Must(x => (x.Services ?? []).All(s => s.Date is null || (s.Date >= x.From && s.Date <= x.To))
				&& (x.Tables ?? []).All(t => t.Date >= x.From && t.Date <= x.To))
			.WithErrorCode(ValidationErrorCodes.OutOfRange).OverridePropertyName("services");
		RuleFor(x => x.DiscountCode).MaximumLength(100);
		RuleFor(x => x.PriceOverride).InclusiveBetween(0m, 1_000_000m).When(x => x.PriceOverride is not null);
		RuleFor(x => x.Note).MaximumLength(Domain.Entities.Reservation.NoteMaxLength);
		RuleFor(x => x.CustomerTags).Must(t => t is null || (t.Count <= BookingRules.MaxTags && t.All(v => v.Length <= 64))).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Guests).Must(g => g is null || (g.Count <= BookingRules.MaxGuests && g.All(v => v.Length <= BookingRules.NameMaxLength)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ManualDiscount!).SetValidator(new AdjustmentValidator()).When(x => x.ManualDiscount is not null);
		RuleFor(x => x.Surcharge!).SetValidator(new AdjustmentValidator()).When(x => x.Surcharge is not null);
		RuleFor(x => x.Customer!).SetValidator(new CustomerInputValidator()).When(x => x.Customer is not null);
		RuleForEach(x => x.Spots).ChildRules(spot =>
		{
			// pacchetto o listino della convenzione, non tutti e due; senza nessuno dei due vale solo per una riga con il prezzo
			// concordato che resta uguale (lo controlla il salvataggio: booking.package_required)
			spot.RuleFor(s => s).Must(s => s.PriceListId is null || s.AgreementPriceListId is null)
				.WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("priceListId");
			spot.RuleFor(s => s).Must(s => s.AgreementPriceListId is null && s.VoucherPriceListId is null || s.AgreementPartnerId is not null)
				.WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("agreementPartnerId");
			spot.RuleFor(s => s).Must(s => (s.From is null) == (s.To is null) && (s.From is null || s.To >= s.From))
				.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
			spot.RuleFor(s => s.ManualPrice).InclusiveBetween(0m, 1_000_000m).When(s => s.ManualPrice is not null);
			spot.RuleFor(s => s.Seats).InclusiveBetween((short)1, (short)500).When(s => s.Seats is not null);
			spot.RuleForEach(s => s.Additionals).ChildRules(a =>
			{
				a.RuleFor(x => x.Quantity).InclusiveBetween((short)1, (short)100);
				a.RuleFor(x => x.Dates).Must(d => d is null || d.Count <= BookingRules.MaxDays).WithErrorCode(ValidationErrorCodes.Invalid);
			});
		});
		// Spot di una prenotazione dentro le date della prenotazione.
		RuleFor(x => x).Must(x => x.Spots.All(s => s.From is null || (s.From >= x.From && s.To <= x.To)))
			.WithErrorCode(ValidationErrorCodes.OutOfRange).OverridePropertyName("spots");
	}
}

public sealed class CreateReservationValidator : AbstractValidator<CreateReservationRequest>
{
	public CreateReservationValidator()
	{
		RuleFor(x => x.Reservation).NotNull().SetValidator(new SaveReservationValidator());
		RuleFor(x => x.PaidWith).Must(m => m is null || BookingRules.PaymentModes.Contains(m)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class AdjustmentValidator : AbstractValidator<AdjustmentInput>
{
	public AdjustmentValidator()
	{
		RuleFor(x => x.Type).Must(t => BookingRules.AdjustmentTypes.Contains(t)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Value).GreaterThanOrEqualTo(0m);
		RuleFor(x => x.Value).LessThanOrEqualTo(100m).When(x => x.Type == "percentage");
		RuleFor(x => x.Value).LessThanOrEqualTo(1_000_000m);
		RuleFor(x => x.Label).MaximumLength(120);
	}
}

public sealed class CustomerInputValidator : AbstractValidator<CustomerInput>
{
	public CustomerInputValidator()
	{
		RuleFor(x => x.FullName).MaximumLength(BookingRules.NameMaxLength);
		RuleFor(x => x.Email).OptionalEmail();
		RuleFor(x => x.Phone).PhoneNumber();
		RuleFor(x => x.PhoneCountryCode).PhonePrefix();
	}
}

public sealed class MoveReservationValidator : AbstractValidator<MoveReservationRequest>
{
	public MoveReservationValidator()
	{
		RuleFor(x => x).Must(x => (x.From is null) == (x.To is null) && (x.From is null || x.To >= x.From))
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
	}
}

public sealed class RecordPaymentValidator : AbstractValidator<RecordPaymentRequest>
{
	public RecordPaymentValidator()
	{
		RuleFor(x => x.Amount).GreaterThan(0m).LessThanOrEqualTo(1_000_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Mode).Must(m => m is null || BookingRules.PaymentModes.Contains(m)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Note).MaximumLength(BookingRules.PaymentNoteMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
	}
}

public sealed class MarkPaidValidator : AbstractValidator<MarkPaidRequest>
{
	public MarkPaidValidator()
		=> RuleFor(x => x.Mode).Must(m => m is null || BookingRules.PaymentModes.Contains(m)).WithErrorCode(ValidationErrorCodes.Invalid);
}

public sealed class DeleteReservationsValidator : AbstractValidator<DeleteReservationsRequest>
{
	public DeleteReservationsValidator()
	{
		RuleFor(x => x.Ids).NotEmpty().Must(i => i.Count <= BulkIdsRequest.MaxIds)
				.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
		// il voucher è al posto del rimborso, dell'annullo degli scontrini e degli incassi eliminati, con uno solo fra
		// percentuale e sconto esistente
		RuleFor(x => x.IsVoucher)
			.Must((x, voucher) => !voucher || !x.Refund && !x.VoidReceipts && !x.DeletePayments && (x.VoucherPercentageValue is not null || x.IdVoucher is not null))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.VoucherPercentageValue)
			.Must((x, p) => p is not { } value || x.IsVoucher && x.IdVoucher is null && value > 0 && value <= 100 && decimal.Round(value, 2) == value)
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.IdVoucher)
			.Must((x, id) => id is null || x.IsVoucher && x.VoucherPercentageValue is null && id != Guid.Empty)
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.VoucherReservationIds)
			.Must((x, ids) => ids is null || x.IdVoucher is not null && ids.Count > 0 && ids.Distinct().Count() == ids.Count && ids.All(x.Ids.Contains))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.RefundMode)
			.Must((x, mode) => mode is null || x.Refund && Shared.Contracts.Payment.PaymentModeCodes.Manual.Contains(mode))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.VoucherEmails)
			.Must((x, emails) => emails is null || x.IsVoucher && emails.Count <= x.Ids.Count
				&& emails.Select(e => e.ReservationId).Distinct().Count() == emails.Count && emails.All(e => x.Ids.Contains(e.ReservationId)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.VoucherEmails).ChildRules(e => e.RuleFor(v => v.Email).NotEmpty().OptionalEmail());
	}
}

public sealed class CleanupMoveValidator : AbstractValidator<CleanupMoveRequest>
{
	public CleanupMoveValidator()
	{
		RuleFor(x => x.Ids).NotEmpty().Must(i => i.Count <= BulkIdsRequest.MaxIds)
				.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
		RuleFor(x => x.Password).NotEmpty().MaximumLength(256);
	}
}

public sealed class BulkIdsValidator : AbstractValidator<BulkIdsRequest>
{
	public BulkIdsValidator()
		=> RuleFor(x => x.Ids).NotEmpty().Must(i => i.Count <= BulkIdsRequest.MaxIds)
				.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
}

public sealed class CreateHoldsValidator : AbstractValidator<CreateHoldsRequest>
{
	public CreateHoldsValidator()
	{
		RuleFor(x => x).Must(x => (x.SpotIds is { Count: > 0 }) != (x.Segments is { Count: > 0 }))
			.WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("spotIds");
		RuleFor(x => x.SpotIds).Must(s => s is null || s.Count <= BookingRules.MaxHoldItems)
			.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BookingRules.MaxHoldItems));
		RuleFor(x => x.Segments).Must(s => s is null || s.Count <= BookingRules.MaxHoldItems)
			.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BookingRules.MaxHoldItems));
		RuleFor(x => x).Must(x => x.To >= x.From && x.To.DayNumber - x.From.DayNumber < BookingRules.MaxDays)
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to").When(x => x.SpotIds is { Count: > 0 });
		RuleForEach(x => x.Segments).Must(s => s.To >= s.From && s.To.DayNumber - s.From.DayNumber < BookingRules.MaxDays)
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart);
		RuleFor(x => x.DayPart).Must(p => p is null || BookingRules.DayParts.Contains(p)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class CreateGroupValidator : AbstractValidator<CreateGroupRequest>
{
	public CreateGroupValidator()
	{
		RuleFor(x => x.Name).NotEmpty().MaximumLength(Domain.Entities.BookingGroup.NameMaxLength);
		RuleFor(x => x.ReservationIds).NotEmpty().Must(i => i.Count <= BulkIdsRequest.MaxIds)
				.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
	}
}

public sealed class RenameGroupValidator : AbstractValidator<RenameGroupRequest>
{
	public RenameGroupValidator() => RuleFor(x => x.Name).NotEmpty().MaximumLength(Domain.Entities.BookingGroup.NameMaxLength);
}

public sealed class GroupMembersValidator : AbstractValidator<GroupMembersRequest>
{
	public GroupMembersValidator()
		=> RuleFor(x => x.ReservationIds).NotEmpty().Must(i => i.Count <= BulkIdsRequest.MaxIds)
				.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
}

public sealed class GroupPaymentValidator : AbstractValidator<GroupPaymentRequest>
{
	public GroupPaymentValidator()
	{
		RuleFor(x => x.Amount).GreaterThan(0m).LessThanOrEqualTo(1_000_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Mode).Must(m => m is null || BookingRules.PaymentModes.Contains(m)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ReservationIds).Must(i => i is null || i.Count > 0).WithErrorCode(ValidationErrorCodes.Invalid)
			.Must(i => i is null || i.Count <= BulkIdsRequest.MaxIds)
			.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
	}
}

public sealed class CreateGroupPaymentLinkValidator : AbstractValidator<CreateGroupPaymentLinkRequest>
{
	public CreateGroupPaymentLinkValidator()
	{
		RuleFor(x => x.Amount).GreaterThan(0m).LessThanOrEqualTo(1_000_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ReservationIds).Must(i => i is null || i.Count > 0).WithErrorCode(ValidationErrorCodes.Invalid)
			.Must(i => i is null || i.Count <= BulkIdsRequest.MaxIds)
			.WithErrorCode(ValidationErrorCodes.MaxItems).WithState(_ => BookingRules.MaxItemsArgs(BulkIdsRequest.MaxIds));
		RuleFor(x => x.Email).MaximumLength(254).WithErrorCode(ValidationErrorCodes.MaxLength)
			.EmailAddress().WithErrorCode(ValidationErrorCodes.Invalid).When(x => !string.IsNullOrWhiteSpace(x.Email));
		RuleFor(x => x.Language).Must(l => l is null || Shared.Localization.SupportedLanguages.TryParse(l, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class SplitReservationValidator : AbstractValidator<SplitReservationRequest>
{
	public SplitReservationValidator()
	{
		RuleFor(x => x.Mode).Must(m => m is null or SplitModes.Proportional or SplitModes.Manual).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Shares).NotEmpty().When(x => x.Mode == SplitModes.Manual).WithErrorCode(ValidationErrorCodes.Required);
		RuleFor(x => x.Shares).Must(s => s is null || s.Count == 0).When(x => x.Mode != SplitModes.Manual).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Shares).ChildRules(s =>
		{
			s.RuleFor(v => v.Total).GreaterThanOrEqualTo(0m).LessThanOrEqualTo(1_000_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
			s.RuleFor(v => v.Paid).GreaterThanOrEqualTo(0m).Must(a => a is null || decimal.Round(a.Value, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid)
				.When(v => v.Paid is not null);
		});
	}
}

public sealed class SwapReservationsValidator : AbstractValidator<SwapReservationsRequest>
{
	public SwapReservationsValidator()
		=> RuleFor(x => x).Must(x => (x.From is null || x.To is null || x.To >= x.From) && x.LineId != x.WithLineId)
			.WithErrorCode(ValidationErrorCodes.Invalid).OverridePropertyName("withLineId");
}

public sealed class GuidedSearchValidator : AbstractValidator<GuidedSearchQuery>
{
	public GuidedSearchValidator()
	{
		RuleFor(x => x).Must(x => x.To >= x.From && x.To.DayNumber - x.From.DayNumber < BookingRules.MaxDays)
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
		RuleFor(x => x.DayPart).Must(p => p is null || BookingRules.DayParts.Contains(p)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.MaxMoves).InclusiveBetween(0, 100).When(x => x.MaxMoves is not null);
		RuleFor(x => x.SpotType).MaximumLength(40);
	}
}

public sealed class RepeatPlanValidator : AbstractValidator<RepeatPlanRequest>
{
	public RepeatPlanValidator()
	{
		RuleFor(x => x).Must(x => x.To >= x.From && x.To.DayNumber - x.From.DayNumber < BookingRules.MaxDays)
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
		RuleFor(x => x.Weekdays).NotEmpty().Must(w => w.All(d => d is >= 1 and <= 7)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.DayPart).Must(p => p is null || BookingRules.DayParts.Contains(p)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

/// <summary>Elenco dei gruppi: ricerca sul nome.</summary>
/// <param name="SortBy">name, reservations, createdAt.</param>
public sealed record GroupQuery(string? Search, int Page = 1, int PageSize = 25, string? SortBy = null, string? SortDir = null);

public sealed class GroupQueryValidator : AbstractValidator<GroupQuery>
{
	public GroupQueryValidator()
	{
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
		RuleFor(x => x.PageSize).Must(s => BookingRules.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortBy).Must(s => s is null or "name" or "reservations" or "createdAt").WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDir).Must(s => s is null or SortDirections.Asc or SortDirections.Desc).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Search).MaximumLength(100);
	}
}

/// <summary>Filtri della pagina Prenotazioni, del Database e del Cestino.</summary>
/// <param name="Status">pending, confirmed, cancelled.</param>
/// <param name="PaymentStatus">paid, partial, unpaid.</param>
/// <param name="Channel">customer, manager.</param>
/// <param name="Search">Numero di prenotazione, nome, email o telefono del cliente, nome della postazione.</param>
/// <param name="SpotId">Storico di una postazione: le prenotazioni che la contengono.</param>
public sealed record ReservationQuery(
	DateOnly? From, DateOnly? To, string? Status, string? PaymentStatus, string? Channel, Guid? AgreementPartnerId, bool? Seasonal,
	string? Search, int Page = 1, int PageSize = 25, string? SortBy = null, string? SortDir = null, Guid? SpotId = null);

public sealed class ReservationQueryValidator : AbstractValidator<ReservationQuery>
{
	public ReservationQueryValidator()
	{
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
		RuleFor(x => x.PageSize).Must(s => BookingRules.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Status).Must(s => s is null or "pending" or "confirmed" or "cancelled").WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.PaymentStatus).Must(s => s is null || BookingRules.PaymentStatuses.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Channel).Must(s => s is null or "customer" or "manager").WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortBy).Must(s => s is null || BookingRules.SortFields.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDir).Must(s => s is null or SortDirections.Asc or SortDirections.Desc).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Search).MaximumLength(100);
		RuleFor(x => x).Must(x => x.From is null || x.To is null || x.To >= x.From).WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
	}
}

public sealed class OnlineReservationValidator : AbstractValidator<OnlineReservationRequest>
{
	/// <summary>Tavoli al massimo in una prenotazione online.</summary>
	public const int OnlineTablesMax = 10;

	public OnlineReservationValidator()
	{
		RuleFor(x => x.Customer).NotNull();
		RuleFor(x => x.Customer.FullName).NotEmpty().PersonName(BookingRules.NameMaxLength).When(x => x.Customer is not null);
		RuleFor(x => x.Customer.Email).OptionalEmail().When(x => x.Customer is not null && !string.IsNullOrEmpty(x.Customer.Email));
		RuleFor(x => x.Customer.Phone).PhoneNumber().When(x => x.Customer is not null);
		RuleFor(x => x.Customer.PhoneCountryCode).PhonePrefix().When(x => x.Customer is not null);
		RuleFor(x => x).Must(x => x.To >= x.From && x.To.DayNumber - x.From.DayNumber < BookingRules.MaxDays)
			.WithErrorCode(ValidationErrorCodes.EndBeforeStart).OverridePropertyName("to");
		RuleFor(x => x.DayPart).Must(p => p is null || BookingRules.DayParts.Contains(p)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Spots).NotNull().Must(s => s.Count <= BookingRules.MaxSpots).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x).Must(x => x.Spots is { Count: > 0 } || x.Services is { Count: > 0 } || x.Tables is { Count: > 0 })
			.WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("spots");
		RuleFor(x => x.Tables).Must(t => t is null || (t.Count <= OnlineTablesMax && t.All(i => i.Covers is >= 1 and <= 100)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x).Must(x => (x.Tables ?? []).All(t => t.Date >= x.From && t.Date <= x.To))
			.WithErrorCode(ValidationErrorCodes.OutOfRange).OverridePropertyName("tables");
		RuleFor(x => x.Spots).Must(s => s is null || s.Select(i => i.SpotId).Distinct().Count() == s.Count).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.PaymentMethod).NotEmpty().MaximumLength(40);
		RuleFor(x => x.DiscountCode).MaximumLength(100);
		RuleFor(x => x.Note).MaximumLength(1000);
		RuleFor(x => x.Services).Must(s => s is null || (s.Count <= 50 && s.All(i => i.ManualPrice is null && i.Quantity is >= 1 and <= 100)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x).Must(x => (x.Services ?? []).All(s => s.Date is null || (s.Date >= x.From && s.Date <= x.To)))
			.WithErrorCode(ValidationErrorCodes.OutOfRange).OverridePropertyName("services");
		RuleFor(x => x.Channel).Must(c => c is null or "site" or "iframe" or "app").WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SavedCardId).MaximumLength(255);
		RuleFor(x => x.PrepaidCard).NotNull().WithErrorCode(ValidationErrorCodes.Required)
			.When(x => x.PaymentMethod == Shared.Contracts.Catalog.OnlinePaymentMethods.PayAtPropertyPrepaid);
		RuleFor(x => x.PrepaidCard!.Number).NotEmpty().MaximumLength(40).When(x => x.PrepaidCard is not null);
		RuleFor(x => x.PrepaidCard!.Email).NotEmpty().OptionalEmail().When(x => x.PrepaidCard is not null);
	}
}

/// <summary>
/// Tabelle Database e Cestino: ogni filtro una volta sola e con almeno un valore; i giorni sono i primi 10 caratteri.
/// </summary>
public sealed class ReservationTableQueryValidator : TableQueryValidator
{
	public ReservationTableQueryValidator() : base(ReservationTableFields.Sortable, ReservationTableFields.Filters)
	{
		RuleFor(x => x.Filters).Must(ReservationTableFilters.AreValid).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => x.Filters is not null && x.Filters.All(f => f is not null && ReservationTableFields.Filters.Contains(f.Field) && f.Value is not null));
		RuleFor(x => x.Filters).Must(ReservationTableFilters.EndNotBeforeStart).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
			.When(x => x.Filters is not null && x.Filters.All(f => f is not null && ReservationTableFields.Filters.Contains(f.Field) && f.Value is not null)
				&& ReservationTableFilters.AreValid(x.Filters));
	}
}

/// <summary>Tabella della pagina Prenotazioni: periodo e tendine del popup Filtri, ognuno una volta sola e senza valori ripetuti.</summary>
public sealed class BookingListQueryValidator : TableQueryValidator
{
	public BookingListQueryValidator() : base(BookingListFields.Sortable, BookingListFields.Filters)
	{
		RuleFor(x => x.Filters).Must(f => ReservationTableFilters.AreValid(f) && ReservationTableFilters.NoRepeatedValues(f))
			.WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => BookingListExportValidator.AreKnown(x.Filters));
		RuleFor(x => x.Filters).Must(ReservationTableFilters.EndNotBeforeStart).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
			.When(x => BookingListExportValidator.AreKnown(x.Filters) && ReservationTableFilters.AreValid(x.Filters));
	}
}

/// <summary>File della pagina Prenotazioni: gli stessi controlli della tabella, senza pagine, più il formato.</summary>
public sealed class BookingListExportValidator : AbstractValidator<BookingListExportRequest>
{
	public BookingListExportValidator()
	{
		RuleFor(x => x.Search).MaximumLength(TableQuery.SearchMaxLength);
		RuleFor(x => x.SortField).Must(f => string.IsNullOrEmpty(f) || BookingListFields.Sortable.Contains(f)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDirection).NotNull().WithErrorCode(ValidationErrorCodes.Invalid)
			.Must(d => TableSortDirections.All.Contains(d)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Filters).Must(AreKnown).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Filters).Must(f => ReservationTableFilters.AreValid(f) && ReservationTableFilters.NoRepeatedValues(f))
			.WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => AreKnown(x.Filters));
		RuleFor(x => x.Filters).Must(ReservationTableFilters.EndNotBeforeStart).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
			.When(x => AreKnown(x.Filters) && ReservationTableFilters.AreValid(x.Filters));
		RuleFor(x => x.Format).Must(f => f is null || BookingListExportFormats.All.Contains(f)).WithErrorCode(ValidationErrorCodes.Invalid);
	}

	/// <summary>Solo i filtri della pagina, ognuno con i suoi valori.</summary>
	public static bool AreKnown(IReadOnlyList<TableFilter>? filters)
		=> filters is null || filters.All(f => f is not null && BookingListFields.Filters.Contains(f.Field) && f.Value is not null);
}

/// <summary>Lettura dei filtri delle tabelle Database e Cestino, già validati.</summary>
public static class ReservationTableFilters
{
	public static bool AreValid(IReadOnlyList<TableFilter>? filters)
	{
		if (filters is null)
			return true;
		if (filters.Select(f => f.Field).Distinct().Count() != filters.Count)
			return false;
		return filters.All(f => f.Value.Count > 0 && f.Value.All(v => v is not null) && f.Field switch
		{
			ReservationTableFields.DatetimeFrom or ReservationTableFields.DatetimeTo => f.Value.Count == 1 && Day(f.Value[0]) is not null,
			ReservationTableFields.BookingTypology => f.Value.All(ReservationTypologies.All.Contains),
			ReservationTableFields.AgreementBooking => f.Value.All(v => v is ReservationTableFields.Yes or ReservationTableFields.No),
			ReservationTableFields.IdAffiliatedHotel => f.Value.All(v => Guid.TryParse(v, out _)),
			ReservationTableFields.PaymentStatus => f.Value.All(PaymentStatuses.All.Contains),
			BookingListFields.Expiring => f.Value.Count == 1 && ExpiringFilters.Days.ContainsKey(f.Value[0]),
			BookingListFields.Online => f.Value.Distinct().Count() == f.Value.Count && f.Value.All(OnlineFilters.All.Contains),
			BookingListFields.ReservationKind => f.Value.Count == 1 && ReservationKindFilters.All.Contains(f.Value[0]),
			BookingListFields.SeasonalBooking or BookingListFields.VoucherBooking
				=> f.Value.Count == 1 && f.Value[0] is ReservationTableFields.Yes or ReservationTableFields.No,
			BookingListFields.IdGroup => f.Value.All(v => Guid.TryParse(v, out _)),
			_ => false,
		});
	}

	/// <summary>Nessun filtro con lo stesso valore due volte (la pagina Prenotazioni li manda senza doppioni).</summary>
	public static bool NoRepeatedValues(IReadOnlyList<TableFilter>? filters)
		=> filters is null || filters.All(f => f.Value.Distinct().Count() == f.Value.Count);

	public static bool EndNotBeforeStart(IReadOnlyList<TableFilter>? filters)
		=> Day(Value(filters, ReservationTableFields.DatetimeFrom)) is not { } from
			|| Day(Value(filters, ReservationTableFields.DatetimeTo)) is not { } to
			|| to >= from;

	/// <summary>Il giorno scritto nei primi 10 caratteri (<c>yyyy-MM-dd</c>), senza fuso.</summary>
	public static DateOnly? Day(string? value)
		=> value is { Length: >= 10 } && DateOnly.TryParseExact(value[..10], "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
			System.Globalization.DateTimeStyles.None, out var day) ? day : null;

	public static string? Value(IReadOnlyList<TableFilter>? filters, string field)
		=> filters?.FirstOrDefault(f => f.Field == field)?.Value.FirstOrDefault();

	public static IReadOnlyList<string> Values(IReadOnlyList<TableFilter>? filters, string field)
		=> filters?.FirstOrDefault(f => f.Field == field)?.Value ?? [];
}

public sealed class SharingSettingsValidator : AbstractValidator<SharingSettingsDto>
{
	public SharingSettingsValidator()
	{
		RuleFor(x => x.MinBookingDays).InclusiveBetween(1, 366).When(x => x.MinBookingDays is not null);
		RuleFor(x => x.ManualCreditUnitsPerDay).InclusiveBetween(0, 1000);
		RuleFor(x => x.ManualCreditAmount).InclusiveBetween(0m, 100_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.VoucherCreditAmount).InclusiveBetween(0m, 100_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.CardTopUpAmount).InclusiveBetween(0m, 100_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		// Un'assegnazione accesa vuole i suoi valori; spenta, lo 0 va bene.
		RuleFor(x => x.ManualCreditUnitsPerDay).GreaterThan(0).When(x => x.ManualCreditEnabled);
		RuleFor(x => x.ManualCreditAmount).GreaterThan(0m).When(x => x.ManualCreditEnabled);
		RuleFor(x => x.VoucherCreditAmount).GreaterThan(0m).When(x => x.VoucherCreditEnabled);
		RuleFor(x => x.CardTopUpAmount).GreaterThan(0m).When(x => x.CardTopUpEnabled);
	}
}

public sealed class ReleaseDaysValidator : AbstractValidator<ReleaseDaysRequest>
{
	public ReleaseDaysValidator()
	{
		RuleFor(x => x.Kind).Must(k => k is ReleaseKinds.Absence or ReleaseKinds.Sharing).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Dates).NotEmpty().Must(d => d.Count <= BookingRules.MaxDays).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.DayPart).Must(p => p is null || BookingRules.DayParts.Contains(p)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.RecalculatePrice).Equal(false).When(x => x.Kind == ReleaseKinds.Sharing).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class WithdrawDaysValidator : AbstractValidator<WithdrawDaysRequest>
{
	public WithdrawDaysValidator()
		=> RuleFor(x => x.OfferIds).NotEmpty().Must(i => i.Count <= BookingRules.MaxDays).WithErrorCode(ValidationErrorCodes.Invalid);
}

public sealed class SharingQueryValidator : AbstractValidator<SharingQuery>
{
	public SharingQueryValidator()
	{
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
		RuleFor(x => x.PageSize).Must(s => BookingRules.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Kind).Must(k => k is null or ReleaseKinds.Sharing or ReleaseKinds.Absence or ReleaseKinds.All).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Status).Must(k => k is null or "available" or "completed").WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Search).MaximumLength(100);
	}
}

public sealed class CreditAdjustmentValidator : AbstractValidator<CreditAdjustmentRequest>
{
	public CreditAdjustmentValidator()
	{
		RuleFor(x => x).Must(x => x.Units != 0 || x.Amount != 0).WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("units");
		RuleFor(x => x.Units).InclusiveBetween(-100_000, 100_000);
		RuleFor(x => x.Amount).InclusiveBetween(-100_000m, 100_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Note).MaximumLength(255);
	}
}

public sealed class CreateExtraValidator : AbstractValidator<CreateExtraRequest>
{
	public CreateExtraValidator()
	{
		RuleFor(x => x.Description).NotEmpty().MaximumLength(Domain.Entities.BookingExtra.DescriptionMaxLength);
		RuleFor(x => x.Amount).GreaterThan(0m).LessThanOrEqualTo(1_000_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.VatRate).Must(v => v is null || Domain.Entities.BookingExtra.VatRates.Contains(v.Value)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Note).MaximumLength(Domain.Entities.BookingExtra.NoteMaxLength);
		RuleFor(x => x.Mode).Must(m => m is null || BookingRules.PaymentModes.Contains(m)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class UpdateExtraValidator : AbstractValidator<UpdateExtraRequest>
{
	public UpdateExtraValidator()
	{
		RuleFor(x => x.Description).NotEmpty().MaximumLength(Domain.Entities.BookingExtra.DescriptionMaxLength);
		RuleFor(x => x.Amount).GreaterThan(0m).LessThanOrEqualTo(1_000_000m).Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.VatRate).Must(v => v is null || Domain.Entities.BookingExtra.VatRates.Contains(v.Value)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Note).MaximumLength(Domain.Entities.BookingExtra.NoteMaxLength);
	}
}
