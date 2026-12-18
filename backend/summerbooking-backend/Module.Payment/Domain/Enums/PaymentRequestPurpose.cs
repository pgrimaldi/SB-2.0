namespace Module.Payment.Domain.Enums;

/// <summary>A cosa serve un link di pagamento (<see cref="Entities.PaymentRequestLink"/>).</summary>
public enum PaymentRequestPurpose
{
	/// <summary>Pagare una parte o tutto il residuo.</summary>
	Payment = 0,

	/// <summary>Dare una nuova carta a garanzia dopo che la banca ha rifiutato il blocco: l'importo si blocca soltanto.</summary>
	Guarantee = 1
}
