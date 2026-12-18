namespace Module.Payment.Domain.Enums;

/// <summary>Stato di un promemoria dello scadenziario: lo cambia solo il gestore.</summary>
public enum DueReminderStatus
{
	Unpaid = 0,
	Paid = 1
}
