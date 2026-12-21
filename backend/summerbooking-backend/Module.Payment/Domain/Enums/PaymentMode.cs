namespace Module.Payment.Domain.Enums;

/// <summary>
/// Modalità con cui è avvenuto un movimento di incasso (<see cref="Entities.LedgerEntry"/>). Copia
/// per-schema di Module.Booking.Domain.Enums.PaymentMode: i tipi ENUM PostgreSQL sono per-schema, non
/// condivisibili cross-schema.
/// </summary>
public enum PaymentMode
{
	Cash = 0,
	/// <summary>Carta al POS in spiaggia («Carta POS offline»).</summary>
	CreditCard = 1,
	BankTransfer = 2,
	Other = 3,
	PrepaidCard = 4,
	/// <summary>Carta pagata online («Carta POS online»), anche con Apple Pay e Google Pay.</summary>
	OnlineCard = 5,
	Paypal = 6,
	Klarna = 7,
	Satispay = 8
}
