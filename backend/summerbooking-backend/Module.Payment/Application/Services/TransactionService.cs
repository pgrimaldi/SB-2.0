using BuildingBlocks.Application.Validation;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Identity;
using Shared.Dtos;
using Shared.Localization;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Pagina «Transazioni»: tutti i movimenti di cassa dello stabilimento (incassi, acconti, rimborsi, ricariche delle
/// tessere), con filtri, totali in fondo e file. Le righe eliminate o modificate non ci sono; il cassiere giornaliero
/// vede solo oggi, l'utente «user1» solo i movimenti con un metodo.
/// </summary>
public sealed class TransactionService
{
	private readonly ILedgerRepository _ledger;
	private readonly PaymentScope _scope;
	private readonly ICustomerDirectory _customers;
	private readonly IUserDirectory _users;
	private readonly ITransactionExportWriter _writer;
	private readonly IRequestLanguage _language;
	private readonly PaymentAudit _audit;
	private readonly TransactionQueryValidator _queryValidator;
	private readonly TransactionExportValidator _exportValidator;

	public TransactionService(
		ILedgerRepository ledger, PaymentScope scope, ICustomerDirectory customers, IUserDirectory users, ITransactionExportWriter writer,
		IRequestLanguage language, PaymentAudit audit, TransactionQueryValidator queryValidator, TransactionExportValidator exportValidator)
	{
		_ledger = ledger;
		_scope = scope;
		_customers = customers;
		_users = users;
		_writer = writer;
		_language = language;
		_audit = audit;
		_queryValidator = queryValidator;
		_exportValidator = exportValidator;
	}

	public async Task<TransactionPageDto> ListAsync(TableQuery query, CancellationToken ct = default)
	{
		_queryValidator.EnsureValid(query);
		var filter = await FilterAsync(query.SearchText, query.Filters, query.SortField, query.Descending, ct);
		var (rows, total) = await _ledger.ListTableAsync(filter, query.Page, query.PageSize, ct);
		return new TransactionPageDto(total, await RowsAsync(rows, ct), Totals(await _ledger.TotalsAsync(filter, ct)));
	}

	/// <summary>
	/// Tutte le righe che la tabella troverebbe, nello stesso ordine, con i totali. Oltre
	/// <see cref="TransactionExportFormats.MaxRows"/> righe il file non si fa: si chiede di restringere filtri o periodo.
	/// </summary>
	public async Task<TabularFile> ExportAsync(TransactionExportRequest request, CancellationToken ct = default)
	{
		_exportValidator.EnsureValid(request);
		var search = string.IsNullOrWhiteSpace(request.Search) ? null : request.Search.Trim();
		var filter = await FilterAsync(search, request.Filters, request.SortField, request.SortDirection == TableSortDirections.Descending, ct);
		var (rows, total) = await _ledger.ListTableAsync(filter, 1, TransactionExportFormats.MaxRows, ct);
		if (total > TransactionExportFormats.MaxRows)
			throw DomainException.Unprocessable(PaymentErrors.ExportTooLarge, new Dictionary<string, object?> { ["max"] = TransactionExportFormats.MaxRows });

		var format = request.Format ?? TransactionExportFormats.Xlsx;
		var file = _writer.Write(await RowsAsync(rows, ct), Totals(await _ledger.TotalsAsync(filter, ct)), format, _language.Language, _scope.UtcNow);
		await _audit.RecordAsync(AuditActionCodes.Payment.TransactionsExported, filter.PropertyId, AuditActionCodes.Payment.Targets.LedgerEntry, null,
			new Dictionary<string, object?> { ["rows"] = rows.Count, ["format"] = format }, ct: ct);
		return file with { FileName = $"{TransactionExportFormats.FileBaseName}-{_scope.Today:yyyy-MM-dd}.{format}" };
	}

	private async Task<TransactionFilter> FilterAsync(
		string? search, IReadOnlyList<TableFilter>? filters, string? sortField, bool descending, CancellationToken ct)
	{
		var propertyId = _scope.PropertyId;
		var types = PaymentFieldRules.Values(filters, TransactionTableFields.Type)
			.Select(v => Codes.TryParse<LedgerEntryType>(v, out var t) ? t : (LedgerEntryType?)null).OfType<LedgerEntryType>().ToList();
		var modeValues = PaymentFieldRules.Values(filters, TransactionTableFields.Mode);
		var modes = modeValues.Select(v => Codes.TryParse<PaymentMode>(v, out var m) ? m : (PaymentMode?)null).OfType<PaymentMode>().ToList();
		var online = PaymentFieldRules.Values(filters, TransactionTableFields.Online).FirstOrDefault() is { } o ? o == "true" : (bool?)null;
		var operators = PaymentFieldRules.Values(filters, TransactionTableFields.Operator).Select(Guid.Parse).ToList();

		var fromDay = PaymentFieldRules.Day(filters, TransactionTableFields.DateFrom);
		var toDay = PaymentFieldRules.Day(filters, TransactionTableFields.DateTo);
		if (_scope.OnlyToday)
			fromDay = toDay = _scope.Today;
		IReadOnlyList<Guid> customerIds = search is null ? [] : await _customers.SearchAllAsync(propertyId, search, false, ct);

		return new TransactionFilter(
			propertyId, types, modes, modeValues.Contains(TransactionTableFields.NoMode), online, operators,
			fromDay is { } f ? PaymentScope.StartOfDay(f) : null, toDay is { } t2 ? PaymentScope.StartOfDay(t2.AddDays(1)) : null,
			_scope.OnlyWithMode, search, customerIds, sortField, descending);
	}

	private async Task<IReadOnlyList<TransactionRowDto>> RowsAsync(IReadOnlyList<LedgerEntry> rows, CancellationToken ct)
	{
		var userIds = rows.Select(r => r.RecordedByUserId).OfType<Guid>().Distinct().ToList();
		var users = userIds.Count == 0 ? new Dictionary<Guid, UserSummary>() : await _users.FindManyAsync(userIds, ct);
		return rows.Select(e => new TransactionRowDto(
			e.PublicId, e.OccurredAt, e.ReservationPublicId, e.BookingNumberSnapshot, e.CustomerPublicId, e.CustomerNameSnapshot, e.SpotLabelsSnapshot,
			Codes.Of(e.EntryType), e.PaymentMode is { } m ? Codes.Of(m) : null, PaymentRules.IsOnline(e.Source), e.SignedAmount, e.Note,
			e.RecordedByUserId, e.RecordedByUserId is { } u && users.TryGetValue(u, out var user) ? user.DisplayName : null)).ToList();
	}

	private static TransactionTotalsDto Totals(IReadOnlyList<TransactionTotalRow> rows)
	{
		static decimal Signed(TransactionTotalRow r) => r.Direction == LedgerDirection.In ? r.Amount : -r.Amount;
		var incoming = rows.Where(r => r.Direction == LedgerDirection.In).Sum(r => r.Amount);
		var outgoing = rows.Where(r => r.Direction == LedgerDirection.Out).Sum(r => r.Amount);
		var byMode = rows.GroupBy(r => r.Mode)
			.Select(g => new TransactionModeTotalDto(g.Key is { } m ? Codes.Of(m) : null, g.Sum(Signed)))
			.OrderByDescending(t => t.Amount).ToList();
		var byType = rows.GroupBy(r => r.Type)
			.Select(g => new TransactionTypeTotalDto(Codes.Of(g.Key), g.Sum(Signed)))
			.OrderBy(t => t.Type, StringComparer.Ordinal).ToList();
		var online = rows.Where(r => r.Mode is PaymentMode.OnlineCard or PaymentMode.Paypal or PaymentMode.Klarna or PaymentMode.Satispay).Sum(Signed);
		return new TransactionTotalsDto(incoming, outgoing, incoming - outgoing, byMode, byType, online);
	}
}
