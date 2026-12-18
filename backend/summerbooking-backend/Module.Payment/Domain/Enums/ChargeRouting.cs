namespace Module.Payment.Domain.Enums;

/// <summary>Su quale conto Stripe passa un pagamento online (<see cref="Entities.Charge"/>).</summary>
public enum ChargeRouting
{
	/// <summary>
	/// Sul conto di Summer Booking, girato allo stabilimento meno la commissione: i costi di Stripe sono di Summer Booking.
	/// </summary>
	Destination = 0,

	/// <summary>Direttamente sul conto dello stabilimento, senza commissione (stabilimento esente su quel canale).</summary>
	Direct = 1
}
