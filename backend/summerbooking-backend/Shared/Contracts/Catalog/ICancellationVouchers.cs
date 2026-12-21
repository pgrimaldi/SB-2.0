namespace Shared.Contracts.Catalog;

/// <summary>Voucher dato al cliente al posto del rimborso: codice da usare una volta, importo, validità sui giorni prenotati.</summary>
public sealed record CancellationVoucher(Guid Id, string Code, decimal Amount, DateOnly ValidFrom, DateOnly ValidUntil);

public enum CancellationVoucherRevoke
{
	/// <summary>La prenotazione non aveva voucher.</summary>
	None = 0,
	/// <summary>Voucher ritirato: non si può più usare.</summary>
	Revoked = 1,
	/// <summary>Voucher già usato da un'altra prenotazione: resta.</summary>
	AlreadyUsed = 2,
}

/// <summary>
/// Voucher sull'eliminazione di una prenotazione pagata: un codice sconto a importo fisso dello stabilimento, che si
/// vede anche in Impostazioni › Sconti e voucher. Lo implementa Catalog.
/// </summary>
public interface ICancellationVouchers
{
	/// <summary>Crea il voucher con un codice nuovo dello stabilimento.</summary>
	Task<CancellationVoucher> IssueAsync(
		Guid propertyId, Guid reservationId, string bookingNumber, decimal amount, DateOnly validFrom, DateOnly validUntil, Guid? userId,
		CancellationToken ct = default);

	/// <summary>True se la prenotazione ha un voucher già usato.</summary>
	Task<bool> IsUsedAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	/// <summary>Ritira il voucher della prenotazione che esce dal cestino, se non è già stato usato.</summary>
	Task<CancellationVoucherRevoke> RevokeAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);
}
