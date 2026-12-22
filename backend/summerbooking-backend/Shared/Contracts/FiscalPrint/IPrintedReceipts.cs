namespace Shared.Contracts.FiscalPrint;

/// <summary>Uno scontrino stampato sul registratore RT per una prenotazione.</summary>
/// <param name="Amount">Importo dato dal registratore; null se non l'ha dato.</param>
public sealed record PrintedReceipt(Guid Id, Guid ReservationId, DateTime PrintedAt, decimal? Amount);

/// <summary>Scontrini stampati delle prenotazioni: lo implementa FiscalPrint, lo legge Booking (dettaglio della prenotazione).</summary>
public interface IPrintedReceipts
{
	Task<IReadOnlyList<PrintedReceipt>> ListAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default);
}
