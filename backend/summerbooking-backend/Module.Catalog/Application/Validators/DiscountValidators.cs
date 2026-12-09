using BuildingBlocks.Application.Validation;
using FluentValidation;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Utils;

namespace Module.Catalog.Application.Validators;

public sealed class DiscountQueryValidator : AbstractValidator<DiscountQuery>
{
	public DiscountQueryValidator()
	{
		RuleFor(x => x.Search).MaximumLength(CatalogQueryRules.SearchMaxLength);
		RuleFor(x => x.SortBy).Must(s => s is null || DiscountSortFields.All.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDir).Must(s => s is null or SortDirections.Asc or SortDirections.Desc).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
		RuleFor(x => x.PageSize).Must(s => CatalogQueryRules.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class SaveDiscountRequestValidator : AbstractValidator<SaveDiscountRequest>
{
	public SaveDiscountRequestValidator()
	{
		RuleFor(x => x.Code).NotEmpty().Must(c => c.Trim().Length <= Discount.CodeMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength)
			.WithState(_ => DiscountRulesValidation.Max(Discount.CodeMaxLength));
		RuleFor(x => x.Name).Must(n => n!.Trim().Length <= Discount.NameMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength)
			.WithState(_ => DiscountRulesValidation.Max(Discount.NameMaxLength)).When(x => x.Name is not null);
		RuleFor(x => x.Type).Must(t => Codes.TryParse<DiscountType>(t, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Value).GreaterThan(0m).LessThanOrEqualTo(100m).When(x => x.Type == Codes.Of(DiscountType.Percentage));
		RuleFor(x => x.Value).GreaterThan(0m).LessThanOrEqualTo(100_000m).When(x => x.Type == Codes.Of(DiscountType.Fixed));
		RuleFor(x => x.Value).Must(DiscountRulesValidation.TwoDecimals).WithErrorCode(ValidationErrorCodes.OutOfRange);
		RuleFor(x => x.Scope).Must(s => Codes.TryParse<DiscountScope>(s, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ServiceCategories).Must(c => c is null || c.All(v => Codes.TryParse<DiscountServiceCategory>(v, out _))).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x).Must(x => x.Scope == Codes.Of(DiscountScope.All) || (x.ServiceCategories?.Count ?? 0) + (x.SectorIds?.Count ?? 0) > 0)
			.WithErrorCode(ValidationErrorCodes.Required).OverridePropertyName("serviceCategories");
		RuleFor(x => x.Channel).Must(c => Codes.TryParse<DiscountApplicableChannel>(c, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.MaxUses).GreaterThan(0).When(x => x.MaxUses is not null);
		RuleFor(x => x.Periods).Must(p => p is null || p.Count <= Discount.MaxWindows && p.All(r => r is not null && r.EndsOn >= r.StartsOn))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Periods).NotEmpty().When(x => !x.RequiresCode).WithErrorCode(ValidationErrorCodes.Required);
		RuleForEach(x => x.Periods).Where(p => p is not null).ChildRules(p =>
		{
			p.RuleFor(i => i.Weekdays).Must(ContentRules.Weekdays).WithErrorCode(ValidationErrorCodes.Invalid);
			p.RuleFor(i => i.TimeRanges).Must(DiscountRulesValidation.TimeRanges).WithErrorCode(ValidationErrorCodes.Invalid);
		});
		RuleFor(x => x.Weekdays).Must(ContentRules.Weekdays).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.TimeRanges).Must(DiscountRulesValidation.TimeRanges).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

/// <summary>Popup «Aggiungi» e «Modifica» di Impostazioni › Sconti e voucher.</summary>
public sealed class SaveVoucherRequestValidator : AbstractValidator<SaveVoucherRequest>
{
	public SaveVoucherRequestValidator()
	{
		RuleFor(x => x.VoucherName).Must(n => !string.IsNullOrWhiteSpace(n)).WithErrorCode(ValidationErrorCodes.Required)
			.Must(n => n!.Trim().Length <= Discount.NameMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength)
			.WithState(_ => DiscountRulesValidation.Max(Discount.NameMaxLength));
		RuleFor(x => x.VoucherCode).Must(c => !string.IsNullOrWhiteSpace(c)).WithErrorCode(ValidationErrorCodes.Required)
			.Must(c => c!.Trim().Length <= Discount.CodeMaxLength).WithErrorCode(ValidationErrorCodes.MaxLength)
			.WithState(_ => DiscountRulesValidation.Max(Discount.CodeMaxLength));
		RuleFor(x => x.IsCodeRequired).NotNull().WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.IsEnabled).NotNull().WithErrorCode(ValidationErrorCodes.Invalid);

		RuleFor(x => x.ValidityPeriods).Must(p => p is null || p.Count <= Discount.MaxWindows && p.All(i => i is not null))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ValidityPeriods).Must(p => p is { Count: > 0 }).WithErrorCode(ValidationErrorCodes.Required)
			.When(x => x.IsCodeRequired == false);
		RuleForEach(x => x.ValidityPeriods).Where(p => p is not null).ChildRules(p =>
		{
			p.RuleFor(i => i!.ValidFrom).NotNull().WithErrorCode(ValidationErrorCodes.Required);
			p.RuleFor(i => i!.ValidTo).NotNull().WithErrorCode(ValidationErrorCodes.Required);
			p.RuleFor(i => i!.ValidTo).Must((i, to) => DiscountRulesValidation.Day(to!.Value) >= DiscountRulesValidation.Day(i!.ValidFrom!.Value))
				.WithErrorCode(ValidationErrorCodes.EndBeforeStart).When(i => i!.ValidFrom is not null && i.ValidTo is not null);
			p.RuleFor(i => i!.DaysOfWeek).Must(d => d is { Count: > 0 } && d.All(v => v is >= 1 and <= 7)).WithErrorCode(ValidationErrorCodes.Required);
			p.RuleFor(i => i!.TimeSlots).Must(DiscountRulesValidation.TimeSlots).WithErrorCode(ValidationErrorCodes.Invalid);
		});

		RuleFor(x => x.DiscountType).Must(t => Codes.TryParse<DiscountType>(t, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.DiscountValue).Must((x, v) => v is { } value && value > 0 && DiscountRulesValidation.TwoDecimals(value)
				&& value <= (x.DiscountType == Codes.Of(DiscountType.Percentage) ? 100m : 100_000m))
			.WithErrorCode(ValidationErrorCodes.OutOfRange);
		RuleFor(x => x.DiscountScope).Must(s => Codes.TryParse<DiscountScope>(s, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ServiceCategories).Must(c => c is null || c.All(v => Codes.TryParse<DiscountServiceCategory>(v, out _)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.ServiceCategories).Must((x, c) => (c?.Count ?? 0) + (x.IdSectors?.Count ?? 0) > 0).WithErrorCode(ValidationErrorCodes.Required)
			.When(x => x.DiscountScope is { } s && s != Codes.Of(DiscountScope.All) && Codes.TryParse<DiscountScope>(s, out _));
		RuleFor(x => x.IdSectors).Must(s => s is null || s.All(id => id != Guid.Empty)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.MaxUseQuantity).GreaterThanOrEqualTo(1).WithErrorCode(ValidationErrorCodes.OutOfRange).When(x => x.MaxUseQuantity is not null);
	}
}

public sealed class DiscountTableQueryValidator : TableQueryValidator
{
	public DiscountTableQueryValidator() : base(DiscountTableFields.All, []) { }
}

public sealed class VoucherIdsRequestValidator : AbstractValidator<VoucherIdsRequest>
{
	public VoucherIdsRequestValidator() => RuleFor(x => x.IdVouchers).BulkIds();
}

internal static class DiscountRulesValidation
{
	public static Dictionary<string, object?> Max(int max) => new() { ["max"] = max };

	public static bool TwoDecimals(decimal value) => decimal.Round(value, 2) == value;

	/// <summary>Il giorno UTC di una data del popup.</summary>
	public static DateOnly Day(DateTime value) => DateOnly.FromDateTime(value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : value);

	public static bool TimeRanges(IReadOnlyList<DateRangeTimeDto>? ranges)
		=> ranges is null || ranges.Count <= Discount.MaxTimeRanges && ranges.All(r => r is not null && r.To > r.From);

	public static bool TimeSlots(IReadOnlyList<VoucherTimeSlotDto?>? slots)
		=> slots is null || slots.Count <= Discount.MaxTimeRanges && slots.All(s => s is not null
			&& SaveBathhouseGeneralRequestValidator.Time(s.From) is { } from && SaveBathhouseGeneralRequestValidator.Time(s.To) is { } to && to > from);
}
