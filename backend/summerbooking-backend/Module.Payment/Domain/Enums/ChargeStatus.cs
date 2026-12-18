namespace Module.Payment.Domain.Enums;

/// <summary>Stato interno di una transazione online, derivato dallo stato Stripe (<see cref="Entities.Charge"/>).</summary>
public enum ChargeStatus
{
	Pending = 0,

	/// <summary>Importo bloccato sulla carta, non ancora incassato.</summary>
	Authorized = 1,

	Succeeded = 2,
	Failed = 3,
	Canceled = 4,
	Refunded = 5,
	PartiallyRefunded = 6,

	/// <summary>Carta a garanzia salvata: il blocco dell'importo parte più avanti.</summary>
	CardSaved = 7
}
