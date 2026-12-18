namespace Module.Payment.Domain.Enums;

/// <summary>Verso di un promemoria dello scadenziario.</summary>
public enum DueReminderKind
{
	/// <summary>Soldi che lo stabilimento deve ricevere.</summary>
	Receivable = 0,

	/// <summary>Soldi che lo stabilimento deve pagare (fornitori).</summary>
	Payable = 1
}
