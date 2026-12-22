using BuildingBlocks.Application.Validation;
using Module.Booking.Application.Abstractions;
using Module.Booking.Application.Dtos;
using Module.Booking.Application.Validators;
using Module.Booking.Domain;
using Module.Booking.Domain.Entities;
using Module.Booking.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Localization;

namespace Module.Booking.Application.Services;

/// <summary>
/// Tabella della pagina Prenotazioni e il suo file (Esporta e Stampa): le prenotazioni dello stabilimento fuori dal cestino,
/// con ricerca, periodo, ordine e pagine nel database. Nomi dei clienti e importi solo a chi li vede; un affiliato con le
/// postazioni limitate vede solo le prenotazioni con una sua postazione.
/// </summary>
public sealed class BookingListService
{
	private readonly IReservationRepository _reservations;
	private readonly SpotDirectory _spots;
	private readonly ReservationSearch _search;
	private readonly BookingScope _scope;
	private readonly BookingListQueryValidator _validator;
	private readonly BookingListExportValidator _exportValidator;
	private readonly IBookingListExportWriter _writer;
	private readonly IBookingCatalog _catalog;
	private readonly IRequestLanguage _language;
	private readonly BookingAudit _audit;

	public BookingListService(
		IReservationRepository reservations, SpotDirectory spots, ReservationSearch search, BookingScope scope, BookingListQueryValidator validator,
		BookingListExportValidator exportValidator, IBookingListExportWriter writer, IBookingCatalog catalog, IRequestLanguage language,
		BookingAudit audit)
	{
		_audit = audit;
		_reservations = reservations;
		_spots = spots;
		_search = search;
		_scope = scope;
		_validator = validator;
		_exportValidator = exportValidator;
		_writer = writer;
		_catalog = catalog;
		_language = language;
	}

	public async Task<TablePage<BookingListRowDto>> ListAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		_validator.EnsureValid(query);
		_search.EnsureSortable(query.SortField);
		var filter = await FilterAsync(propertyId, query.SearchText, query.Filters, query.SortField, query.Descending, query.Page, query.PageSize, ct);
		var (items, total) = await _reservations.ListTableAsync(filter, ct);
		return new TablePage<BookingListRowDto>(total, items.Select(Row).ToList());
	}

	/// <summary>
	/// Tutte le righe che la tabella troverebbe, nello stesso ordine. Oltre <see cref="BookingRules.ExportMaxRows"/> righe il
	/// file non si fa: si chiede di restringere ricerca o periodo. Ogni file scrive una voce nel registro, come gli altri
	/// elenchi esportati (contatti, registro).
	/// </summary>
	public async Task<TabularFile> ExportAsync(BookingListExportRequest request, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		_exportValidator.EnsureValid(request);
		_search.EnsureSortable(request.SortField);
		var search = string.IsNullOrWhiteSpace(request.Search) ? null : request.Search.Trim();
		var filter = await FilterAsync(propertyId, search, request.Filters, request.SortField,
			request.SortDirection == TableSortDirections.Descending, 1, BookingRules.ExportMaxRows, ct);
		var (items, total) = await _reservations.ListTableAllAsync(filter, BookingRules.ExportMaxRows, ct);
		if (total > BookingRules.ExportMaxRows)
			throw DomainException.Unprocessable(BookingErrors.ExportTooLarge, new Dictionary<string, object?> { ["max"] = BookingRules.ExportMaxRows });

		var format = request.Format ?? BookingListExportFormats.Xlsx;
		var propertyName = format == BookingListExportFormats.Pdf
			? (await _catalog.FindOnlineRulesAsync(propertyId, ct))?.PropertyName ?? ""
			: "";
		var file = _writer.Write(items.Select(Row).ToList(), format, _language.Language, propertyName, _scope.UtcNow);
		await _audit.RecordPropertyAsync(AuditActionCodes.Booking.ReservationsExported, propertyId,
			new Dictionary<string, object?> { ["rows"] = items.Count, ["format"] = format }, ct);
		return file with { FileName = $"{BookingListExportFormats.FileBaseName}-{_scope.Today:yyyy-MM-dd}.{format}" };
	}

	private async Task<ReservationTableFilter> FilterAsync(
		Guid propertyId, string? search, IReadOnlyList<TableFilter>? filters, string? sortField, bool descending, int page, int pageSize,
		CancellationToken ct)
	{
		IReadOnlyList<Guid> customerIds = search is null ? [] : await _search.CustomerIdsAsync(search, null, ct);
		IReadOnlyList<Guid> spotIds = search is null ? [] : await _search.SpotIdsAsync(search, null, ct);
		var today = _scope.Today;
		int? expiringDays = ReservationTableFilters.Value(filters, BookingListFields.Expiring) is { } expiring ? ExpiringFilters.Days[expiring] : null;
		static bool? YesNo(string? value) => value is null ? null : value == ReservationTableFields.Yes;
		return new ReservationTableFilter(
			propertyId, false, search, customerIds, _search.ByCustomerName, spotIds,
			ReservationTableFilters.Day(ReservationTableFilters.Value(filters, ReservationTableFields.DatetimeFrom)),
			ReservationTableFilters.Day(ReservationTableFilters.Value(filters, ReservationTableFields.DatetimeTo)),
			[], null, ReservationTableFilters.Values(filters, ReservationTableFields.IdAffiliatedHotel).Select(Guid.Parse).ToList(),
			ReservationTableFilters.Values(filters, ReservationTableFields.PaymentStatus), await _spots.RestrictedSpotIdsAsync(ct),
			string.IsNullOrEmpty(sortField) ? null : sortField, descending, page, pageSize, WithLines: true,
			EndsFrom: expiringDays is null ? null : today.AddDays(1), EndsTo: expiringDays is { } days ? today.AddDays(days) : null,
			Online: ReservationTableFilters.Values(filters, BookingListFields.Online),
			Kind: ReservationTableFilters.Value(filters, BookingListFields.ReservationKind) switch
			{
				ReservationKindFilters.Spot => ReservationKind.Spot,
				ReservationKindFilters.Service => ReservationKind.Service,
				_ => null,
			},
			Seasonal: YesNo(ReservationTableFilters.Value(filters, BookingListFields.SeasonalBooking)),
			GroupIds: ReservationTableFilters.Values(filters, BookingListFields.IdGroup).Select(Guid.Parse).ToList(),
			HasEnteredCode: YesNo(ReservationTableFilters.Value(filters, BookingListFields.VoucherBooking)));
	}

	/// <summary>Le postazioni senza nome non si mostrano: una prenotazione di soli servizi ha l'elenco vuoto.</summary>
	private BookingListRowDto Row(Reservation r)
	{
		var amounts = _scope.CanSeeAmounts;
		return new BookingListRowDto(
			r.PublicId, _scope.VisibleName(r.CustomerNameSnapshot), Day(r.StayFrom), Day(r.StayTo), ReservationService.PaymentStatusOf(r),
			r.Lines.Where(l => l.DeletedAt is null && !string.IsNullOrEmpty(l.SpotLabelSnapshot)).OrderBy(l => l.StartDate).ThenBy(l => l.Id)
				.Select(l => l.SpotLabelSnapshot!).Distinct().ToList(),
			amounts ? r.Total : null, amounts ? r.BalanceDue : null);
	}

	private static DateTime? Day(DateOnly? day) => day is { } d ? d.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc) : null;
}
