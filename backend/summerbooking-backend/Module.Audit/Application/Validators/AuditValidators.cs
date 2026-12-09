using System.Globalization;
using BuildingBlocks.Application.Validation;
using FluentValidation;
using Shared.Contracts.Audit;
using Module.Audit.Application.Dtos;
using Module.Audit.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Utils;

namespace Module.Audit.Application.Validators;

public static class AuditQueryRules
{
	public static readonly int[] PageSizes = [10, 20, 25, 50, 100];
	public const int SearchMaxLength = 100;
	public const int MaxActionCodes = 50;

	/// <summary>Righe massime di un export: oltre si chiede di restringere le date.</summary>
	public const int ExportMaxRows = 50_000;
}

/// <summary>Regole dei filtri comuni a lista ed export.</summary>
public abstract class AuditFilterValidator<T> : AbstractValidator<T> where T : IAuditEntryFilterQuery
{
	protected AuditFilterValidator()
	{
		RuleFor(x => x.To).GreaterThan(x => x.From).When(x => x.From is not null && x.To is not null);
		RuleFor(x => x.ActionCodes).Must(c => c is null || c.Length <= AuditQueryRules.MaxActionCodes).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.ActionCodes).NotEmpty().MaximumLength(100);
		RuleFor(x => x.Search).MaximumLength(AuditQueryRules.SearchMaxLength);
		RuleFor(x => x.SortDir).Must(s => s is null or SortDirections.Asc or SortDirections.Desc).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

/// <summary>Filtri dell'export dello stabilimento (senza paginazione).</summary>
public class AuditEntryFilterValidator : AuditFilterValidator<AuditEntryListQuery>;

public sealed class AuditEntryListQueryValidator : AuditEntryFilterValidator
{
	public AuditEntryListQueryValidator()
	{
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
		RuleFor(x => x.PageSize).Must(s => AuditQueryRules.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

/// <summary>
/// Regole dei filtri della schermata del registro, comuni a tabella e file. Un campo una volta sola; i giorni sono i
/// primi 10 caratteri (<c>yyyy-MM-dd</c>); i codici d'azione fino a tutti quelli del catalogo.
/// </summary>
public static class AuditLogFilters
{
	public static bool AreKnown(IReadOnlyList<TableFilter>? filters)
		=> filters is null || filters.All(f => f is not null && AuditLogFilterFields.All.Contains(f.Field) && f.Value is not null);

	public static bool AreValid(IReadOnlyList<TableFilter>? filters)
	{
		if (filters is null)
			return true;
		if (filters.Select(f => f.Field).Distinct().Count() != filters.Count)
			return false;
		foreach (var filter in filters)
		{
			var ok = filter.Field switch
			{
				AuditLogFilterFields.DatetimeFrom or AuditLogFilterFields.DatetimeTo => filter.Value.Count == 1 && Day(filter.Value[0]) is not null,
				AuditLogFilterFields.ActionCode => filter.Value.Count <= AuditActionCodes.All.Count
					&& filter.Value.All(c => !string.IsNullOrWhiteSpace(c) && c.Length <= 100),
				AuditLogFilterFields.IdUser => filter.Value.All(v => Guid.TryParse(v, out _)),
				_ => false,
			};
			if (!ok)
				return false;
		}
		return true;
	}

	public static bool EndNotBeforeStart(IReadOnlyList<TableFilter>? filters)
		=> Day(Value(filters, AuditLogFilterFields.DatetimeFrom)) is not { } from
			|| Day(Value(filters, AuditLogFilterFields.DatetimeTo)) is not { } to
			|| to >= from;

	/// <summary>Il giorno di un valore del periodo: i primi 10 caratteri; l'ora non conta.</summary>
	public static DateOnly? Day(string? value)
		=> value is { Length: >= 10 } && DateOnly.TryParseExact(value[..10], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
			? day
			: null;

	public static string? Value(IReadOnlyList<TableFilter>? filters, string field)
		=> filters?.FirstOrDefault(f => f.Field == field)?.Value.FirstOrDefault();
}

/// <summary>Tabella della schermata del registro.</summary>
public sealed class AuditLogTableQueryValidator : TableQueryValidator
{
	public AuditLogTableQueryValidator() : base(AuditLogSortFields.All, AuditLogFilterFields.All)
	{
		RuleFor(x => x.Filters).Must(AuditLogFilters.AreValid).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => AuditLogFilters.AreKnown(x.Filters));
		RuleFor(x => x.Filters).Must(AuditLogFilters.EndNotBeforeStart).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
			.When(x => AuditLogFilters.AreKnown(x.Filters) && AuditLogFilters.AreValid(x.Filters));
	}
}

/// <summary>File della schermata del registro: gli stessi controlli della tabella, senza pagine.</summary>
public sealed class AuditLogExportRequestValidator : AbstractValidator<AuditLogExportRequest>
{
	public AuditLogExportRequestValidator()
	{
		RuleFor(x => x.Search).MaximumLength(AuditQueryRules.SearchMaxLength);
		RuleFor(x => x.SortField).Must(f => string.IsNullOrEmpty(f) || AuditLogSortFields.All.Contains(f)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.SortDirection).NotNull().WithErrorCode(ValidationErrorCodes.Invalid)
			.Must(d => TableSortDirections.All.Contains(d)).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Filters).Must(AuditLogFilters.AreKnown).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Filters).Must(AuditLogFilters.AreValid).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => AuditLogFilters.AreKnown(x.Filters));
		RuleFor(x => x.Filters).Must(AuditLogFilters.EndNotBeforeStart).WithErrorCode(ValidationErrorCodes.EndBeforeStart)
			.When(x => AuditLogFilters.AreKnown(x.Filters) && AuditLogFilters.AreValid(x.Filters));
		RuleFor(x => x.Format).Must(f => f is null || Codes.TryParse<TabularFormat>(f, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

/// <summary>Filtri dell'export del systemadmin (senza paginazione).</summary>
public class PlatformAuditEntryFilterValidator : AuditFilterValidator<PlatformAuditEntryListQuery>
{
	public PlatformAuditEntryFilterValidator()
	{
		RuleForEach(x => x.Categories).Must(c => Codes.TryParse<EntryCategory>(c, out _)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

public sealed class PlatformAuditEntryListQueryValidator : PlatformAuditEntryFilterValidator
{
	public PlatformAuditEntryListQueryValidator()
	{
		RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
		RuleFor(x => x.PageSize).Must(s => AuditQueryRules.PageSizes.Contains(s)).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}
