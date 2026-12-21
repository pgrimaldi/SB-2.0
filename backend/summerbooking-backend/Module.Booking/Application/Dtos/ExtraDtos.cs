namespace Module.Booking.Application.Dtos;

/// <summary>Extra di una prenotazione: aumenta il dovuto.</summary>
/// <param name="VatRate">Aliquota IVA %: 22, 10, 4 o 0.</param>
/// <param name="IsPaid">Pagato a parte quando è stato aggiunto (movimento <paramref name="PaymentEntryId"/>).</param>
public sealed record ReservationExtraDto(
	Guid Id, string Description, decimal Amount, decimal VatRate, DateOnly Date, string? Note, bool IsPaid, Guid? PaymentEntryId,
	DateTime CreatedAt, Guid? CreatedBy);

/// <summary>Nuovo extra.</summary>
/// <param name="VatRate">22, 10, 4 o 0; null = 22.</param>
/// <param name="Date">null = oggi (ora italiana).</param>
/// <param name="Paid">Pagato subito: si registra un incasso dell'importo con il metodo <paramref name="Mode"/>.</param>
/// <param name="Mode">Metodo dell'incasso (cash, credit_card, bank_transfer, other); null = nessun metodo.</param>
public sealed record CreateExtraRequest(
	string? Description, decimal Amount, decimal? VatRate = null, DateOnly? Date = null, string? Note = null, bool Paid = false, string? Mode = null);

/// <summary>Modifica di un extra: l'incasso registrato alla creazione non cambia. Aliquota e giorno null = restano quelli salvati.</summary>
public sealed record UpdateExtraRequest(string? Description, decimal Amount, decimal? VatRate = null, DateOnly? Date = null, string? Note = null);
