using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Promemoria dello scadenziario: un importo da ricevere o da pagare entro una data. È un promemoria libero, senza legami
/// con prenotazioni e incassi: segnarlo «Pagato» cambia solo il suo stato.
/// </summary>
public sealed class DueReminder : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public Guid PropertyId { get; private set; }
	public DueReminderKind Kind { get; private set; }
	public DueReminderStatus Status { get; private set; }

	/// <summary>Cliente dello stabilimento, se il promemoria riguarda un cliente.</summary>
	public Guid? CustomerId { get; private set; }

	/// <summary>Con chi è il conto (cliente o fornitore), come lo ha scritto il gestore.</summary>
	public string CounterpartyName { get; private set; } = null!;

	public string? Description { get; private set; }
	public decimal Amount { get; private set; }
	public DateOnly DueDate { get; private set; }

	/// <summary>Scadenza che si ripete: segnata «Pagato», ne nasce una nuova dopo questi giorni.</summary>
	public short? RepeatEveryDays { get; private set; }

	public string? Note { get; private set; }
	public DateTime? PaidAt { get; private set; }

	/// <summary>Avviso di scadenza vicina già mandato per questa data.</summary>
	public DateTime? DueSoonNotifiedAt { get; private set; }

	/// <summary>Avvisi di scadenza superata già mandati per questa data.</summary>
	public short OverdueNotifications { get; private set; }

	public DateTime? LastOverdueNotifiedAt { get; private set; }
	public Guid? CreatedByUserId { get; private set; }

	/// <summary>Versione della riga (<c>xmin</c>) per il controllo delle modifiche contemporanee.</summary>
	public uint Version { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private DueReminder() { }

	public static DueReminder Create(Guid propertyId, DueReminderData data, Guid? createdBy) => new DueReminder
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = propertyId,
		CreatedByUserId = createdBy,
	}.Apply(data);

	/// <summary>Scrive i dati del gestore. Cambiando la data gli avvisi ripartono da capo.</summary>
	public DueReminder Apply(DueReminderData data)
	{
		if (data.DueDate != DueDate)
		{
			DueSoonNotifiedAt = null;
			OverdueNotifications = 0;
			LastOverdueNotifiedAt = null;
		}
		Kind = data.Kind;
		CustomerId = data.CustomerId;
		CounterpartyName = data.CounterpartyName;
		Description = data.Description;
		Amount = data.Amount;
		DueDate = data.DueDate;
		RepeatEveryDays = data.RepeatEveryDays;
		Note = data.Note;
		return this;
	}

	/// <summary>
	/// Segna «Pagato» o «Non pagato». Restituisce la scadenza successiva quando un promemoria che si ripete diventa pagato,
	/// altrimenti null.
	/// </summary>
	public DueReminder? SetStatus(DueReminderStatus status, DateTime now, Guid? userId)
	{
		if (status == Status)
			return null;
		Status = status;
		PaidAt = status == DueReminderStatus.Paid ? now : null;
		if (status != DueReminderStatus.Paid || RepeatEveryDays is not { } days)
			return null;
		return Create(PropertyId, new DueReminderData(
			Kind, CustomerId, CounterpartyName, Description, Amount, DueDate.AddDays(days), RepeatEveryDays, Note), userId);
	}

	public void MarkDueSoonNotified(DateTime now) => DueSoonNotifiedAt = now;

	public void MarkOverdueNotified(DateTime now)
	{
		OverdueNotifications++;
		LastOverdueNotifiedAt = now;
	}
}

/// <summary>Dati di un promemoria scritti dal gestore.</summary>
public sealed record DueReminderData(
	DueReminderKind Kind, Guid? CustomerId, string CounterpartyName, string? Description, decimal Amount, DateOnly DueDate,
	short? RepeatEveryDays, string? Note);
