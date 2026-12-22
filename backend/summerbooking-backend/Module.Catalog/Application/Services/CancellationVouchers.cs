using System.Security.Cryptography;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Pricing;
using Shared.Contracts.Audit;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Voucher dati al posto del rimborso quando il gestore elimina una prenotazione pagata. Il codice si sceglie con il lock
/// sulla riga dello stabilimento, come le altre scritture dei codici: due eliminazioni contemporanee non prendono lo
/// stesso codice.
/// </summary>
public sealed class CancellationVouchers : ICancellationVouchers
{
	/// <summary>Lettere e cifre del codice, senza quelle che si confondono (0/O, 1/I/L).</summary>
	private const string CodeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
	private const string CodePrefix = "V-";
	private const int CodeLength = 8;
	private const int CodeAttempts = 10;
	private const string NamePrefix = "Voucher prenotazione ";

	private readonly IDiscountRepository _discounts;
	private readonly IPropertyRepository _properties;
	private readonly IUnitOfWork _unitOfWork;
	private readonly IAuditTrail _audit;
	private readonly IDateTimeProvider _clock;

	public CancellationVouchers(
		IDiscountRepository discounts, IPropertyRepository properties, IUnitOfWork unitOfWork, IAuditTrail audit, IDateTimeProvider clock)
	{
		_clock = clock;
		_discounts = discounts;
		_properties = properties;
		_unitOfWork = unitOfWork;
		_audit = audit;
	}

	public async Task<CancellationVoucher> IssueAsync(
		Guid propertyId, Guid reservationId, string bookingNumber, decimal amount, DateOnly validFrom, DateOnly validUntil, Guid? userId,
		CancellationToken ct = default)
	{
		var id = await _properties.FindIdAsync(propertyId, ct) ?? throw new InvalidOperationException("Stabilimento inesistente.");
		Discount voucher;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _discounts.LockPropertyAsync(id, ct);
			var code = await NewCodeAsync(id, ct);
			voucher = Discount.IssueForCancellation(id, reservationId, code, NamePrefix + bookingNumber, amount, validFrom, validUntil, userId);
			_discounts.Add(voucher);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.DiscountCreated, propertyId, voucher, reservationId, ct);
		return new CancellationVoucher(voucher.PublicId, voucher.Code, voucher.Value, validFrom, validUntil);
	}

	public async Task<ExistingDiscountVoucher> RequireUsableAsync(Guid propertyId, Guid discountId, CancellationToken ct = default)
	{
		var id = await _properties.FindIdAsync(propertyId, ct) ?? throw DomainException.NotFound(CatalogErrors.DiscountNotFound);
		var discount = await _discounts.FindAsync(id, discountId, ct) ?? throw DomainException.NotFound(CatalogErrors.DiscountNotFound);
		if (!DiscountRules.IsUsableAsVoucher(discount, DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow))))
			throw DomainException.Unprocessable(CatalogErrors.DiscountNotUsable);
		return new ExistingDiscountVoucher(discount.PublicId, discount.Code, discount.Name, Codes.Of(discount.Type), discount.Value,
			discount.ValidityWindows.Count == 0 ? null : discount.ValidityWindows.Max(w => w.EndsOn));
	}

	public async Task<bool> IsUsedAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
		=> await _properties.FindIdAsync(propertyId, ct) is { } id
			&& (await _discounts.ListIssuedForReservationAsync(id, reservationId, ct)).Any(v => v.UsedCount > 0);

	public async Task<CancellationVoucherRevoke> RevokeAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (await _properties.FindIdAsync(propertyId, ct) is not { } id)
			return CancellationVoucherRevoke.None;
		var vouchers = await _discounts.ListIssuedForReservationAsync(id, reservationId, ct);
		if (vouchers.Count == 0)
			return CancellationVoucherRevoke.None;
		if (vouchers.Any(v => v.UsedCount > 0))
			return CancellationVoucherRevoke.AlreadyUsed;
		foreach (var voucher in vouchers)
			_discounts.Remove(voucher);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var voucher in vouchers)
			await RecordAsync(AuditActionCodes.Catalog.DiscountDeleted, propertyId, voucher, reservationId, ct);
		return CancellationVoucherRevoke.Revoked;
	}

	private async Task<string> NewCodeAsync(long propertyId, CancellationToken ct)
	{
		for (var attempt = 0; attempt < CodeAttempts; attempt++)
		{
			var code = CodePrefix + RandomNumberGenerator.GetString(CodeAlphabet, CodeLength);
			if (!await _discounts.CodeExistsAsync(propertyId, code, null, ct))
				return code;
		}
		throw new InvalidOperationException("Nessun codice libero per il voucher.");
	}

	private Task RecordAsync(string action, Guid propertyId, Discount voucher, Guid reservationId, CancellationToken ct)
		=> _audit.RecordAsync(new AuditEntry(
			AuditCategory.Operator, AuditActionCodes.Catalog.Module, action, PropertyId: propertyId,
			TargetType: AuditActionCodes.Catalog.Targets.Discount, TargetId: voucher.PublicId,
			Metadata: new Dictionary<string, object?>
			{
				["code"] = voucher.Code, ["type"] = Codes.Of(voucher.Type), ["value"] = voucher.Value, ["reservationId"] = reservationId,
			}), ct);
}
