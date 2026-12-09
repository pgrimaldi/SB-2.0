using FluentValidation;
using Shared.Contracts.Errors;
using Shared.Dtos;

namespace BuildingBlocks.Application.Validation;

/// <summary>
/// Regole della richiesta standard delle tabelle. Ogni tabella deriva una classe con i suoi campi ordinabili e
/// filtrabili: un campo che non è nell'elenco dà <c>validation.invalid</c>, non viene ignorato. Le regole sui valori
/// dei singoli filtri le aggiunge la classe derivata.
/// </summary>
public abstract class TableQueryValidator : AbstractValidator<TableQuery>
{
	protected TableQueryValidator(IReadOnlyCollection<string> sortFields, IReadOnlyCollection<string> filterFields)
	{
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.PageSize).Must(s => TableQuery.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Search).MaximumLength(TableQuery.SearchMaxLength);
		RuleFor(x => x.SortField).Must(f => string.IsNullOrEmpty(f) || sortFields.Contains(f)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDirection).NotNull().WithErrorCode(ValidationErrorCodes.Invalid)
			.Must(d => TableSortDirections.All.Contains(d)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Filters)
			.Must(filters => filters is null || filters.All(f => f is not null && filterFields.Contains(f.Field) && f.Value is not null))
			.WithErrorCode(ValidationErrorCodes.Invalid);
	}
}
