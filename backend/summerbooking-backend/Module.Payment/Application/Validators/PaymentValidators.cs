using System.Globalization;
using BuildingBlocks.Application.Validation;
using FluentValidation;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Utils;

namespace Module.Payment.Application.Validators;

/// <summary>Regole comuni dei campi di Payment.</summary>
public static class PaymentFieldRules
{
	public const decimal MaxAmount = 1_000_000m;
	public const int NoteMaxLength = 500;

	/// <summary>Importo in euro: positivo, al massimo due decimali, non oltre il tetto.</summary>
	public static IRuleBuilderOptions<T, decimal> Amount<T>(this IRuleBuilder<T, decimal> rule)
		=> rule.GreaterThan(0m).WithErrorCode(ValidationErrorCodes.OutOfRange)
			.LessThanOrEqualTo(MaxAmount).WithErrorCode(ValidationErrorCodes.OutOfRange)
			.Must(a => decimal.Round(a, 2) == a).WithErrorCode(ValidationErrorCodes.Invalid);

	/// <summary>Metodo scelto a mano dal gestore, oppure nessuno.</summary>
	public static IRuleBuilderOptions<T, string?> ManualMode<T>(this IRuleBuilder<T, string?> rule)
		=> rule.Must(m => m is null || (Codes.TryParse<PaymentMode>(m, out var mode) && PaymentRules.ManualModes.Contains(mode)))
			.WithErrorCode(ValidationErrorCodes.Invalid);

	public static bool IsDay(string? value)
		=> value is not null && DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

	public static DateOnly? Day(IReadOnlyList<TableFilter>? filters, string field)
		=> filters?.FirstOrDefault(f => f.Field == field)?.Value.FirstOrDefault() is { } v
			&& DateOnly.TryParseExact(v, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) ? d : null;

	public static IReadOnlyList<string> Values(IReadOnlyList<TableFilter>? filters, string field)
		=> filters?.FirstOrDefault(f => f.Field == field)?.Value ?? [];
}

public sealed class UpdateEntryValidator : AbstractValidator<UpdateEntryRequest>
{
	public UpdateEntryValidator()
	{
		RuleFor(x => x.Amount).Amount();
		RuleFor(x => x.Mode).ManualMode();
		RuleFor(x => x.Note).MaximumLength(PaymentFieldRules.NoteMaxLength);
	}
}

/// <summary>Filtri di «Transazioni»: valori conosciuti, giorni nel formato <c>yyyy-MM-dd</c>, fine non prima dell'inizio.</summary>
public static class TransactionFilters
{
	public static readonly IReadOnlySet<string> Types = new HashSet<string>
	{
		Codes.Of(LedgerEntryType.Deposit), Codes.Of(LedgerEntryType.Payment), Codes.Of(LedgerEntryType.Refund), Codes.Of(LedgerEntryType.TopUp),
	};

	public static bool AreValid(IReadOnlyList<TableFilter>? filters)
	{
		if (filters is null)
			return true;
		foreach (var f in filters)
		{
			var ok = f.Field switch
			{
				TransactionTableFields.Type => f.Value.All(Types.Contains),
				TransactionTableFields.Mode => f.Value.All(v => v == TransactionTableFields.NoMode || Codes.TryParse<PaymentMode>(v, out _)),
				TransactionTableFields.Online => f.Value.Count <= 1 && f.Value.All(v => v is "true" or "false"),
				TransactionTableFields.Operator => f.Value.All(v => Guid.TryParse(v, out _)),
				TransactionTableFields.DateFrom or TransactionTableFields.DateTo => f.Value.Count == 1 && PaymentFieldRules.IsDay(f.Value[0]),
				_ => false,
			};
			if (!ok)
				return false;
		}
		var from = PaymentFieldRules.Day(filters, TransactionTableFields.DateFrom);
		var to = PaymentFieldRules.Day(filters, TransactionTableFields.DateTo);
		return from is null || to is null || to >= from;
	}
}

public sealed class TransactionQueryValidator : TableQueryValidator
{
	public TransactionQueryValidator() : base(TransactionTableFields.Sortable, TransactionTableFields.Filters)
		=> RuleFor(x => x.Filters).Must(TransactionFilters.AreValid).WithErrorCode(ValidationErrorCodes.Invalid);
}

public sealed class TransactionExportValidator : AbstractValidator<TransactionExportRequest>
{
	public TransactionExportValidator()
	{
		RuleFor(x => x.Search).MaximumLength(TableQuery.SearchMaxLength);
		RuleFor(x => x.SortField).Must(f => string.IsNullOrEmpty(f) || TransactionTableFields.Sortable.Contains(f)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDirection).Must(d => d is null || TableSortDirections.All.Contains(d)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Format).Must(f => f is null || TransactionExportFormats.All.Contains(f)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Filters)
			.Must(filters => filters is null || filters.All(f => f is not null && TransactionTableFields.Filters.Contains(f.Field) && f.Value is not null))
			.WithErrorCode(ValidationErrorCodes.Invalid)
			.Must(TransactionFilters.AreValid).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class BulkIdsValidator : AbstractValidator<BulkIdsRequest>
{
	public BulkIdsValidator() => RuleFor(x => x.Ids).BulkIds();
}

public sealed class ReminderQueryValidator : TableQueryValidator
{
	public ReminderQueryValidator() : base(ReminderTableFields.Sortable, ReminderTableFields.Filters)
		=> RuleFor(x => x.Filters).Must(AreValid).WithErrorCode(ValidationErrorCodes.Invalid);

	private static bool AreValid(IReadOnlyList<TableFilter>? filters)
	{
		if (filters is null)
			return true;
		foreach (var f in filters)
		{
			var ok = f.Field switch
			{
				ReminderTableFields.Status => f.Value.All(v => Codes.TryParse<DueReminderStatus>(v, out _)),
				ReminderTableFields.Kind => f.Value.All(v => Codes.TryParse<DueReminderKind>(v, out _)),
				ReminderTableFields.DueFrom or ReminderTableFields.DueTo => f.Value.Count == 1 && PaymentFieldRules.IsDay(f.Value[0]),
				_ => false,
			};
			if (!ok)
				return false;
		}
		var from = PaymentFieldRules.Day(filters, ReminderTableFields.DueFrom);
		var to = PaymentFieldRules.Day(filters, ReminderTableFields.DueTo);
		return from is null || to is null || to >= from;
	}
}

public sealed class SaveReminderValidator : AbstractValidator<SaveReminderRequest>
{
	public const int CounterpartyMaxLength = 160;
	public const int DescriptionMaxLength = 500;
	public const int ReminderNoteMaxLength = 1000;
	public const short MaxRepeatDays = 366;

	public SaveReminderValidator()
	{
		RuleFor(x => x.Kind).Must(k => k is null || Codes.TryParse<DueReminderKind>(k, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Status).Must(s => s is null || Codes.TryParse<DueReminderStatus>(s, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.CounterpartyName).NotEmpty().WithErrorCode(ValidationErrorCodes.Required)
			.MaximumLength(CounterpartyMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
		RuleFor(x => x.Description).MaximumLength(DescriptionMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
		RuleFor(x => x.Note).MaximumLength(ReminderNoteMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
		RuleFor(x => x.Amount).Amount();
		RuleFor(x => x.RepeatEveryDays).InclusiveBetween((short)1, MaxRepeatDays).When(x => x.RepeatEveryDays is not null)
			.WithErrorCode(ValidationErrorCodes.OutOfRange);
	}
}

public sealed class ReminderStatusValidator : AbstractValidator<ReminderStatusRequest>
{
	public ReminderStatusValidator()
		=> RuleFor(x => x.Status).Must(s => Codes.TryParse<DueReminderStatus>(s, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
}

public sealed class PrepaidCardQueryValidator : TableQueryValidator
{
	public PrepaidCardQueryValidator() : base(PrepaidCardTableFields.Sortable, PrepaidCardTableFields.Filters)
		=> RuleFor(x => x.Filters)
			.Must(filters => filters is null || filters.All(f => f.Field != PrepaidCardTableFields.WithCredit || (f.Value.Count <= 1 && f.Value.All(v => v is "true" or "false"))))
			.WithErrorCode(ValidationErrorCodes.Invalid);
}

public sealed class TopUpValidator : AbstractValidator<TopUpRequest>
{
	public TopUpValidator()
	{
		RuleFor(x => x.Amount).Amount();
		RuleFor(x => x.Mode).ManualMode();
		RuleFor(x => x.Note).MaximumLength(PaymentFieldRules.NoteMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
	}
}

public sealed class ChargeValidator : AbstractValidator<ChargeRequest>
{
	public const int MaxItems = 100;

	public ChargeValidator()
	{
		RuleFor(x => x.Amount).Amount();
		RuleFor(x => x.Description).MaximumLength(PaymentFieldRules.NoteMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
		RuleFor(x => x.Items).Must(i => i is null || i.Count <= MaxItems).WithErrorCode(ValidationErrorCodes.MaxItems);
		RuleForEach(x => x.Items).ChildRules(item =>
		{
			item.RuleFor(i => i.Description).NotEmpty().WithErrorCode(ValidationErrorCodes.Required)
				.MaximumLength(PaymentFieldRules.NoteMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
			item.RuleFor(i => i.Quantity).InclusiveBetween(1, 1000).WithErrorCode(ValidationErrorCodes.OutOfRange);
			item.RuleFor(i => i.UnitPrice).Amount();
		});
		RuleFor(x => x.Description).NotEmpty().When(x => x.Items is null || x.Items.Count == 0).WithErrorCode(ValidationErrorCodes.Required);
	}
}

public sealed class SavePaymentSettingsValidator : AbstractValidator<SavePaymentSettingsRequest>
{
	public SavePaymentSettingsValidator()
	{
		RuleFor(x => x.DisabledOnlineMethods).NotNull().WithErrorCode(ValidationErrorCodes.Required)
			.Must(m => m is null || m.All(v => Codes.TryParse<OnlineMethod>(v, out _))).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ConsumptionVatRate).InclusiveBetween(0m, 100m).WithErrorCode(ValidationErrorCodes.OutOfRange)
			.Must(r => decimal.Round(r, 2) == r).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class SaveCommissionSettingsValidator : AbstractValidator<SaveCommissionSettingsRequest>
{
	public SaveCommissionSettingsValidator()
	{
		RuleFor(x => x.BeachSite).NotNull().WithErrorCode(ValidationErrorCodes.Required).SetValidator(new CommissionChannelValidator());
		RuleFor(x => x.BeachIframe).NotNull().WithErrorCode(ValidationErrorCodes.Required).SetValidator(new CommissionChannelValidator());
		RuleFor(x => x.ServicesSite).NotNull().WithErrorCode(ValidationErrorCodes.Required).SetValidator(new CommissionChannelValidator());
		RuleFor(x => x.ServicesIframe).NotNull().WithErrorCode(ValidationErrorCodes.Required).SetValidator(new CommissionChannelValidator());
		RuleFor(x => x.PaymentLink).NotNull().WithErrorCode(ValidationErrorCodes.Required).SetValidator(new CommissionChannelValidator());
	}
}

public sealed class CommissionChannelValidator : AbstractValidator<ChannelCommissionDto>
{
	public CommissionChannelValidator()
	{
		RuleFor(x => x.Rate).InclusiveBetween(0m, 50m).WithErrorCode(ValidationErrorCodes.OutOfRange)
			.Must(r => decimal.Round(r, 2) == r).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.FixedFee).InclusiveBetween(0m, 100m).WithErrorCode(ValidationErrorCodes.OutOfRange)
			.Must(r => decimal.Round(r, 2) == r).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class RefundEntryValidator : AbstractValidator<RefundEntryRequest>
{
	public RefundEntryValidator()
	{
		RuleFor(x => x.Amount!.Value).Amount().When(x => x.Amount is not null);
		RuleFor(x => x.Mode).Must(m => m is null or "cash" or "bank_transfer" or "credit_card" or "other").WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Note).MaximumLength(PaymentFieldRules.NoteMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength);
	}
}

public sealed class CreatePaymentLinkValidator : AbstractValidator<CreatePaymentLinkRequest>
{
	public CreatePaymentLinkValidator()
	{
		RuleFor(x => x.Amount).Amount();
		RuleFor(x => x.Email).MaximumLength(254).WithErrorCode(ValidationErrorCodes.MaxLength)
			.EmailAddress().WithErrorCode(ValidationErrorCodes.Invalid).When(x => !string.IsNullOrWhiteSpace(x.Email));
		RuleFor(x => x.Language).Must(l => l is null || Shared.Localization.SupportedLanguages.TryParse(l, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class ConnectStripeValidator : AbstractValidator<ConnectStripeRequest>
{
	public ConnectStripeValidator()
	{
		RuleFor(x => x.Code).NotEmpty().WithErrorCode(ValidationErrorCodes.Required).MaximumLength(500).WithErrorCode(ValidationErrorCodes.MaxLength);
		RuleFor(x => x.State).NotEmpty().WithErrorCode(ValidationErrorCodes.Required).MaximumLength(64).WithErrorCode(ValidationErrorCodes.MaxLength);
	}
}

public sealed class RequestPaymentsValidator : AbstractValidator<RequestPaymentsRequest>
{
	public RequestPaymentsValidator() => RuleFor(x => x.ReservationIds).BulkIds();
}

public sealed class PaymentLinkQueryValidator : TableQueryValidator
{
	public PaymentLinkQueryValidator() : base(PaymentLinkTableFields.Sortable, PaymentLinkTableFields.Filters)
		=> RuleFor(x => x.Filters).Must(AreValid).WithErrorCode(ValidationErrorCodes.Invalid);

	private static bool AreValid(IReadOnlyList<TableFilter>? filters)
		=> filters is null || filters.All(f => f.Field switch
		{
			PaymentLinkTableFields.Status => f.Value.All(v => Codes.TryParse<PaymentRequestStatus>(v, out _)),
			PaymentLinkTableFields.DateFrom or PaymentLinkTableFields.DateTo => f.Value.Count == 1 && PaymentFieldRules.IsDay(f.Value[0]),
			_ => false,
		});
}

public sealed class CommissionQueryValidator : TableQueryValidator
{
	public CommissionQueryValidator() : base(CommissionTableFields.Sortable, CommissionTableFields.Filters)
		=> RuleFor(x => x.Filters).Must(AreValid).WithErrorCode(ValidationErrorCodes.Invalid);

	private static bool AreValid(IReadOnlyList<TableFilter>? filters)
		=> filters is null || filters.All(f => f.Field switch
		{
			CommissionTableFields.PropertyId => f.Value.Count is > 0 and <= PaymentRules.MaxBulkIds && f.Value.All(v => Guid.TryParse(v, out _)),
			CommissionTableFields.Channel => f.Value.All(v => Codes.TryParse<CommissionChannel>(v, out _)),
			CommissionTableFields.DateFrom or CommissionTableFields.DateTo => f.Value.Count == 1 && PaymentFieldRules.IsDay(f.Value[0]),
			CommissionTableFields.TotalMin or CommissionTableFields.TotalMax => f.Value.Count == 1
				&& decimal.TryParse(f.Value[0], NumberStyles.Number, CultureInfo.InvariantCulture, out var d) && d >= 0,
			_ => false,
		});
}
