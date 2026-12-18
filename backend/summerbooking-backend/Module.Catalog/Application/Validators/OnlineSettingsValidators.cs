using FluentValidation;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Utils;

namespace Module.Catalog.Application.Validators;

internal static class OnlineRules
{
	public static bool Surcharge(string type, decimal value)
		=> Codes.TryParse<SurchargeType>(type, out var t) && t switch
		{
			SurchargeType.Percentage => value is >= 0 and <= 100,
			SurchargeType.Fixed => value is >= 0 and <= 10_000,
			_ => true,
		};

	public static bool PaymentMethods(IReadOnlyList<string>? codes)
		=> codes is not null && codes.All(c => Codes.TryParse<OnlinePaymentMethod>(c, out _));

	public static bool NotOverlapping(IReadOnlyList<DateRangeDto>? ranges)
	{
		var sorted = (ranges ?? []).OrderBy(r => r.StartsOn).ToList();
		return sorted.Zip(sorted.Skip(1)).All(p => p.Second.StartsOn > p.First.EndsOn);
	}
}

/// <summary>Regole delle opzioni online, uguali nei due salvataggi.</summary>
public abstract class OnlineSettingsFieldsValidator<T> : AbstractValidator<T> where T : IOnlineSettingsFields
{
	protected OnlineSettingsFieldsValidator()
	{
		RuleFor(x => x).Must(x => OnlineRules.Surcharge(x.SurchargeType, x.SurchargeValue)).WithErrorCode(ValidationErrorCodes.Invalid)
			.OverridePropertyName(nameof(IOnlineSettingsFields.SurchargeValue));
		RuleFor(x => x.Scope).Must(c => Codes.TryParse<OnlineBookingScope>(c, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.PaymentMethods).Must(OnlineRules.PaymentMethods).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.AllowedSpotIds).Must(i => i is null || i.Count <= 5000).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.AllowedPeriods).Must(p => p is null || p.Count <= 50).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.AllowedPeriods).Must(r => r.EndsOn >= r.StartsOn).WithErrorCode(ValidationErrorCodes.EndBeforeStart);
		RuleFor(x => x.AllowedPeriods).Must(OnlineRules.NotOverlapping).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.MorningTo).GreaterThan(x => x.MorningFrom!.Value).When(x => x.MorningFrom is not null && x.MorningTo is not null);
		RuleFor(x => x.AfternoonTo).GreaterThan(x => x.AfternoonFrom!.Value).When(x => x.AfternoonFrom is not null && x.AfternoonTo is not null);
		RuleFor(x => x.MaxSpotsPerBooking).GreaterThan((short)0).When(x => x.MaxSpotsPerBooking is not null);
		RuleFor(x => x.MaxBookingsPerDay).GreaterThan((short)0).When(x => x.MaxBookingsPerDay is not null);
		RuleFor(x => x.BookingHorizonDays).InclusiveBetween((short)0, (short)730).When(x => x.BookingHorizonDays is not null);
		RuleFor(x => x.UsefulInfo).MaximumLength(10_000);
		RuleFor(x => x.GoodToKnow).MaximumLength(10_000);
	}
}

/// <summary>Salvataggio del pannello: le regole delle opzioni più quelle di blocco, limiti e legenda.</summary>
public sealed class SaveOnlineSettingsPageRequestValidator : OnlineSettingsFieldsValidator<SaveOnlineSettingsPageRequest>
{
	public const int MaxLegendItems = 30;

	public SaveOnlineSettingsPageRequestValidator()
	{
		RuleFor(x => x.OnlineBookingBlock).Must(c => c is not null && OnlineBookingBlocks.Hours.ContainsKey(c)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.DepositPercent!.Value)
			.InclusiveBetween(OnlineBookingSettings.MinDepositPercent, OnlineBookingSettings.MaxDepositPercent)
			.OverridePropertyName(nameof(SaveOnlineSettingsPageRequest.DepositPercent))
			.When(x => x.DepositPercent is not null);

		RuleFor(x => x.StayLimits).NotNull().Must(l => l!.All(i => i is not null)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.StayLimits).Custom((items, context) => AddRepeatedIds(items?.Select(i => i?.Id), "StayLimits", context)).When(x => x.StayLimits is not null);
		RuleForEach(x => x.StayLimits).Where(i => i is not null).ChildRules(l =>
		{
			l.RuleFor(i => i!.SectorId).NotNull();
			l.RuleFor(i => i!.StartsOn).NotNull();
			l.RuleFor(i => i!.EndsOn).NotNull();
			l.RuleFor(i => i!.EndsOn).Must((i, end) => end >= i!.StartsOn).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
				.When(i => i!.StartsOn is not null && i.EndsOn is not null);
			l.RuleFor(i => i!.MinDays).Must((i, min) => min is not null || i!.MaxDays is not null).WithErrorCode(ValidationErrorCodes.Invalid);
			l.RuleFor(i => i!.MinDays).InclusiveBetween((short)1, (short)366).When(i => i!.MinDays is not null);
			l.RuleFor(i => i!.MaxDays).InclusiveBetween((short)1, (short)366).When(i => i!.MaxDays is not null);
			l.RuleFor(i => i!.MaxDays).GreaterThanOrEqualTo(i => i!.MinDays!.Value)
				.When(i => i!.MinDays is not null && i.MaxDays is not null && i.MaxDays is >= 1 and <= 366);
		});

		RuleFor(x => x.Legend).NotNull().Must(l => l!.Count <= MaxLegendItems && l.All(i => i is not null)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Legend).Custom((items, context) => AddRepeatedIds(items?.Select(i => i?.Id), "Legend", context)).When(x => x.Legend is not null);
		RuleForEach(x => x.Legend).Where(i => i is not null).ChildRules(l =>
			l.RuleFor(i => i!.Label).NotEmpty().MaximumLength(MapLegendItem.LabelMaxLength));
	}

	/// <summary>Un id ripetuto è un errore sulla seconda riga che lo porta.</summary>
	private static void AddRepeatedIds(IEnumerable<Guid?>? ids, string list, ValidationContext<SaveOnlineSettingsPageRequest> context)
	{
		var seen = new HashSet<Guid>();
		var index = 0;
		foreach (var id in ids ?? [])
		{
			if (id is { } value && !seen.Add(value))
				context.AddFailure(new FluentValidation.Results.ValidationFailure($"{list}[{index}].Id", "") { ErrorCode = ValidationErrorCodes.Invalid });
			index++;
		}
	}
}

public sealed class SaveServiceOnlineSettingsRequestValidator : AbstractValidator<SaveServiceOnlineSettingsRequest>
{
	public SaveServiceOnlineSettingsRequestValidator()
	{
		RuleFor(x => x).Must(x => OnlineRules.Surcharge(x.SurchargeType, x.SurchargeValue)).WithErrorCode(ValidationErrorCodes.Invalid)
			.OverridePropertyName(nameof(SaveServiceOnlineSettingsRequest.SurchargeValue));
		RuleFor(x => x.PaymentMethods).Must(OnlineRules.PaymentMethods).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SectionTitle).MaximumLength(2000);
		RuleFor(x => x.UsefulInfo).MaximumLength(10_000);
	}
}

public sealed class SaveStayLimitRequestValidator : AbstractValidator<SaveStayLimitRequest>
{
	public SaveStayLimitRequestValidator()
	{
		RuleFor(x => x.SectorId).NotEmpty();
		RuleFor(x => x.EndsOn).GreaterThanOrEqualTo(x => x.StartsOn).WithErrorCode(ValidationErrorCodes.EndBeforeStart);
		RuleFor(x => x).Must(x => x.MinDays is not null || x.MaxDays is not null).WithErrorCode(ValidationErrorCodes.Invalid)
			.OverridePropertyName(nameof(SaveStayLimitRequest.MinDays));
		RuleFor(x => x.MinDays).InclusiveBetween((short)1, (short)366).When(x => x.MinDays is not null);
		RuleFor(x => x.MaxDays).InclusiveBetween((short)1, (short)366).When(x => x.MaxDays is not null);
		RuleFor(x => x.MaxDays).GreaterThanOrEqualTo(x => x.MinDays!.Value).When(x => x.MinDays is not null && x.MaxDays is not null);
	}
}

public sealed class SaveLegendRequestValidator : AbstractValidator<SaveLegendRequest>
{
	public SaveLegendRequestValidator()
	{
		RuleFor(x => x.Items).NotNull().Must(i => i.Count <= 30).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Items).ChildRules(i => i.RuleFor(x => x.Label).NotEmpty().MaximumLength(MapLegendItem.LabelMaxLength));
	}
}
