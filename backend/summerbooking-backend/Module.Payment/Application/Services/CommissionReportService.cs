using System.Globalization;
using BuildingBlocks.Application.Validation;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain.Enums;
using Shared.Dtos;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Riepilogo delle commissioni per il systemadmin: una riga per ogni pagamento online riuscito, di tutti gli stabilimenti,
/// con i totali calcolati su tutte le righe filtrate (non solo sulla pagina).
/// </summary>
public sealed class CommissionReportService
{
	private readonly IOnlinePaymentRepository _online;
	private readonly CommissionQueryValidator _validator;

	public CommissionReportService(IOnlinePaymentRepository online, CommissionQueryValidator validator)
	{
		_online = online;
		_validator = validator;
	}

	public async Task<CommissionPageDto> ListAsync(TableQuery query, CancellationToken ct = default)
	{
		_validator.EnsureValid(query);
		var from = PaymentFieldRules.Day(query.Filters, CommissionTableFields.DateFrom);
		var to = PaymentFieldRules.Day(query.Filters, CommissionTableFields.DateTo);
		var filter = new CommissionReportFilter(
			PaymentFieldRules.Values(query.Filters, CommissionTableFields.PropertyId).Select(v => Guid.TryParse(v, out var g) ? g : Guid.Empty).ToList(),
			PaymentFieldRules.Values(query.Filters, CommissionTableFields.Channel).Select(v => Codes.TryParse<CommissionChannel>(v, out var c) ? c : default).ToList(),
			from is { } f ? PaymentScope.StartOfDay(f) : null, to is { } t ? PaymentScope.StartOfDay(t.AddDays(1)) : null,
			Amount(query, CommissionTableFields.TotalMin), Amount(query, CommissionTableFields.TotalMax), query.SearchText, query.SortField, query.Descending);
		var (rows, total) = await _online.ListCommissionTableAsync(filter, query.Page, query.PageSize, ct);
		var totals = await _online.CommissionTotalsAsync(filter, ct);
		return new CommissionPageDto(total,
			rows.Select(c => new CommissionRowDto(c.PublicId, c.CustomerNameSnapshot, c.CapturedAt, c.StayFrom, c.StayTo, c.Amount, c.Total, c.ApplicationFeeAmount,
				c.PropertyId, c.PropertyNameSnapshot, c.PropertyCitySnapshot, Codes.Of(c.Channel), c.BookingNumberSnapshot, c.RefundedAmount)).ToList(),
			new CommissionTotalsDto(totals.Count, totals.Amount, totals.Total, totals.Commission));
	}

	private static decimal? Amount(TableQuery query, string field)
		=> PaymentFieldRules.Values(query.Filters, field).FirstOrDefault() is { } v
			&& decimal.TryParse(v, NumberStyles.Number, CultureInfo.InvariantCulture, out var amount) ? amount : null;
}
