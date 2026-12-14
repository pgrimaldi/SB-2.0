using BuildingBlocks.Application.Validation;
using FluentValidation;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Shared.Contracts.Errors;
using Shared.Dtos;

namespace Module.Catalog.Application.Validators;

public sealed class SaveSeasonRequestValidator : AbstractValidator<SaveSeasonRequest>
{
	public SaveSeasonRequestValidator()
	{
		RuleFor(x => x.EndsOn).GreaterThanOrEqualTo(x => x.StartsOn).WithErrorCode(ValidationErrorCodes.EndBeforeStart);
		RuleFor(x => x.NextEndsOn).NotNull().When(x => x.NextStartsOn is not null);
		RuleFor(x => x.NextStartsOn).NotNull().When(x => x.NextEndsOn is not null);
		RuleFor(x => x.NextStartsOn).GreaterThan(x => x.EndsOn).When(x => x.NextStartsOn is not null);
		RuleFor(x => x.NextEndsOn).GreaterThanOrEqualTo(x => x.NextStartsOn!.Value).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
			.When(x => x.NextStartsOn is not null && x.NextEndsOn is not null);
	}
}

public sealed class DeleteTariffPeriodRangesRequestValidator : AbstractValidator<DeleteTariffPeriodRangesRequest>
{
	public DeleteTariffPeriodRangesRequestValidator()
	{
		// come le altre operazioni in blocco: oltre il limite un solo errore, con il massimo, e gli elementi non si controllano
		RuleFor(x => x.Ranges).NotEmpty()
			.Must(r => r!.Count <= BulkIdsRequest.MaxIds).WithErrorCode(ValidationErrorCodes.MaxItems)
			.WithState(_ => new Dictionary<string, object?> { ["max"] = BulkIdsRequest.MaxIds });
		RuleForEach(x => x.Ranges).Cascade(CascadeMode.Continue)
			.NotNull()
			.ChildRules(r =>
			{
				r.RuleFor(i => i!.Key).NotNull();
				r.RuleFor(i => i!.StartsOn).NotNull();
				r.RuleFor(i => i!.EndsOn).NotNull();
			})
			.When(x => x.Ranges is { Count: > 0 } ranges && ranges.Count <= BulkIdsRequest.MaxIds);
	}
}

public sealed class SaveTariffPeriodRequestValidator : AbstractValidator<SaveTariffPeriodRequest>
{
	public const int MaxRanges = 20;

	public SaveTariffPeriodRequestValidator()
	{
		RuleFor(x => x.Name).NotEmpty().MaximumLength(TariffPeriod.NameMaxLength);
		RuleFor(x => x.Ranges).NotEmpty().Must(r => r.Count <= MaxRanges).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Ranges).Must(r => r.EndsOn >= r.StartsOn).WithErrorCode(ValidationErrorCodes.EndBeforeStart);
		RuleFor(x => x.Ranges).Must(NotOverlap).WithErrorCode(ValidationErrorCodes.Invalid).When(x => x.Ranges is { Count: > 1 });
	}

	private static bool NotOverlap(IReadOnlyList<DateRangeDto> ranges)
	{
		var sorted = ranges.OrderBy(r => r.StartsOn).ToList();
		return sorted.Zip(sorted.Skip(1)).All(p => p.Second.StartsOn > p.First.EndsOn);
	}
}

public sealed class SectorTableQueryValidator : TableQueryValidator
{
	public SectorTableQueryValidator() : base(SectorSortFields.All, []) { }
}

public sealed class SectorIdsRequestValidator : AbstractValidator<SectorIdsRequest>
{
	public SectorIdsRequestValidator() => RuleFor(x => x.IdSectors).BulkIds();
}

public sealed class SaveSectorRequestValidator : AbstractValidator<SaveSectorRequest>
{
	public SaveSectorRequestValidator()
	{
		RuleFor(x => x.Name).NotEmpty().MaximumLength(MapSector.NameMaxLength);
	}
}
