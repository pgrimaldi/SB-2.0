using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Movimento di incasso/acconto/spesa/rimborso/rettifica relativo a una prenotazione; append-only.
/// </summary>
public sealed class LedgerEntry : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public Guid PropertyId { get; private set; }
	public Guid? ReservationPublicId { get; private set; }
	public Guid? AgreementLinePublicId { get; private set; }
	public LedgerEntryType EntryType { get; private set; }
	public LedgerDirection Direction { get; private set; }
	public PaymentMode? PaymentMode { get; private set; }
	public LedgerSource Source { get; private set; }
	public long? SourceRefId { get; private set; }
	/// <remarks>Colonna generata (GENERATED ALWAYS ... STORED): di sola lettura, PostgreSQL rifiuta un valore esplicito.</remarks>
	public decimal GrossAmount { get; private set; }
	public decimal NetAmount { get; private set; }
	public decimal VatAmount { get; private set; }
	public decimal VatRate { get; private set; }
	public string Currency { get; private set; } = null!;
	public Guid? CustomerPublicId { get; private set; }
	public string? CustomerNameSnapshot { get; private set; }
	public string? CustomerEmailSnapshot { get; private set; }
	public string? CustomerPhoneSnapshot { get; private set; }
	public Guid? RecordedByUserId { get; private set; }
	public DateTime OccurredAt { get; private set; }
	public DateOnly? StayFrom { get; private set; }
	public DateOnly? StayTo { get; private set; }
	/// <summary>Storno: il movimento che annulla. Il movimento annullato resta com'è e si riconosce da questo riferimento.</summary>
	public long? ReversedEntryId { get; private set; }
	/// <summary>
	/// Chiave dei movimenti che non devono nascere due volte dalla stessa operazione (rimborsi): unica nello stabilimento.
	/// </summary>
	public string? IdempotencyKey { get; private set; }

	/// <summary>Nota libera del gestore.</summary>
	public string? Note { get; private set; }

	/// <summary>Numero della prenotazione al momento del movimento, per «Transazioni» senza leggere Booking.</summary>
	public string? BookingNumberSnapshot { get; private set; }

	/// <summary>Postazioni della prenotazione al momento del movimento, separate da virgola.</summary>
	public string? SpotLabelsSnapshot { get; private set; }

	/// <summary>
	/// Movimento modificato: questa riga prende il posto di quella indicata, che è stata stornata. Una modifica successiva
	/// riparte da questa riga.
	/// </summary>
	public long? ReplacesEntryId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<LedgerEntryLine> Lines { get; private set; } = new List<LedgerEntryLine>();

	private LedgerEntry() { }

	/// <summary>
	/// Incasso o acconto registrato a mano dal gestionale, anche senza metodo. Importo IVA compresa; la ripartizione dell'IVA
	/// per aliquota e le righe per articolo sono da fare (oggi tutto l'importo è imponibile con aliquota 0).
	/// </summary>
	public static LedgerEntry ManualIncome(
		Guid propertyId, Guid reservationId, decimal amount, PaymentMode? mode, bool isDeposit, Guid? customerId, Guid? recordedBy,
		DateTime occurredAt, DateOnly? stayFrom, DateOnly? stayTo, EntryLabels labels, string? note)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		return new LedgerEntry
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = propertyId,
			ReservationPublicId = reservationId,
			EntryType = isDeposit ? LedgerEntryType.Deposit : LedgerEntryType.Payment,
			Direction = LedgerDirection.In,
			PaymentMode = mode,
			Source = LedgerSource.Manual,
			NetAmount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
			Currency = "EUR",
			CustomerPublicId = customerId,
			RecordedByUserId = recordedBy,
			OccurredAt = occurredAt,
			StayFrom = stayFrom,
			StayTo = stayTo,
			Note = note,
			BookingNumberSnapshot = labels.BookingNumber,
			SpotLabelsSnapshot = labels.SpotLabels,
			CustomerNameSnapshot = labels.CustomerName,
		};
	}

	/// <summary>
	/// Incasso online (carta, PayPal, Klarna, Satispay, link o tessera usata dal sito): la parte dello stabilimento, senza la
	/// commissione. Un pagamento online scrive al massimo un incasso (chiave sul pagamento).
	/// </summary>
	public static LedgerEntry OnlineIncome(
		Guid propertyId, Guid reservationId, decimal amount, PaymentMode mode, LedgerSource source, bool isDeposit, long? sourceRefId, string idempotencyKey,
		Guid? customerId, DateTime occurredAt, DateOnly? stayFrom, DateOnly? stayTo, EntryLabels labels)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		return new LedgerEntry
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = propertyId,
			ReservationPublicId = reservationId,
			EntryType = isDeposit ? LedgerEntryType.Deposit : LedgerEntryType.Payment,
			Direction = LedgerDirection.In,
			PaymentMode = mode,
			Source = source,
			SourceRefId = sourceRefId,
			NetAmount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
			Currency = "EUR",
			CustomerPublicId = customerId,
			OccurredAt = occurredAt,
			StayFrom = stayFrom,
			StayTo = stayTo,
			IdempotencyKey = idempotencyKey,
			BookingNumberSnapshot = labels.BookingNumber,
			SpotLabelsSnapshot = labels.SpotLabels,
			CustomerNameSnapshot = labels.CustomerName,
		};
	}

	/// <summary>Ricarica di una tessera prepagata: un incasso con il suo metodo, fuori dalle prenotazioni.</summary>
	public static LedgerEntry TopUp(
		Guid propertyId, decimal amount, PaymentMode? mode, Guid customerId, string? customerName, Guid? recordedBy, DateTime occurredAt,
		string? note)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		return new LedgerEntry
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = propertyId,
			EntryType = LedgerEntryType.TopUp,
			Direction = LedgerDirection.In,
			PaymentMode = mode,
			Source = LedgerSource.Wallet,
			NetAmount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
			Currency = "EUR",
			CustomerPublicId = customerId,
			CustomerNameSnapshot = customerName,
			RecordedByUserId = recordedBy,
			OccurredAt = occurredAt,
			Note = note,
		};
	}

	/// <summary>
	/// Nuova versione di un movimento modificato dal gestore: stessa prenotazione, tipo, verso e origine, con importo,
	/// metodo, data e nota nuovi. Il movimento di prima va stornato nella stessa operazione.
	/// </summary>
	public static LedgerEntry ReplacementOf(
		LedgerEntry original, decimal amount, PaymentMode? mode, DateTime occurredAt, string? note, Guid? recordedBy)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		return new LedgerEntry
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = original.PropertyId,
			ReservationPublicId = original.ReservationPublicId,
			EntryType = original.EntryType,
			Direction = original.Direction,
			PaymentMode = mode,
			Source = original.Source,
			SourceRefId = original.SourceRefId,
			NetAmount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
			Currency = original.Currency,
			CustomerPublicId = original.CustomerPublicId,
			CustomerNameSnapshot = original.CustomerNameSnapshot,
			RecordedByUserId = recordedBy,
			OccurredAt = occurredAt,
			StayFrom = original.StayFrom,
			StayTo = original.StayTo,
			Note = note,
			BookingNumberSnapshot = original.BookingNumberSnapshot,
			SpotLabelsSnapshot = original.SpotLabelsSnapshot,
			ReplacesEntryId = original.Id,
		};
	}

	/// <summary>Uscita di rimborso con lo stesso metodo dell'incasso: l'incasso originale resta.</summary>
	public static LedgerEntry RefundOf(
		Guid propertyId, Guid reservationId, decimal amount, PaymentMode? mode, LedgerSource source, Guid? customerId, Guid? recordedBy, DateTime occurredAt,
		string? idempotencyKey = null, EntryLabels? labels = null, long? sourceRefId = null)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		return new LedgerEntry
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = propertyId,
			ReservationPublicId = reservationId,
			EntryType = LedgerEntryType.Refund,
			Direction = LedgerDirection.Out,
			PaymentMode = mode,
			Source = source,
			SourceRefId = sourceRefId,
			NetAmount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
			Currency = "EUR",
			CustomerPublicId = customerId,
			RecordedByUserId = recordedBy,
			OccurredAt = occurredAt,
			IdempotencyKey = idempotencyKey,
			BookingNumberSnapshot = labels?.BookingNumber,
			SpotLabelsSnapshot = labels?.SpotLabels,
			CustomerNameSnapshot = labels?.CustomerName,
		};
	}

	/// <summary>
	/// Storno di un movimento: stesso tipo, metodo, origine e importo, verso opposto, così pagato, acconto e saldi per metodo
	/// tornano come prima senza cancellare niente.
	/// </summary>
	public static LedgerEntry ReversalOf(LedgerEntry original, Guid? recordedBy, DateTime occurredAt)
		=> new()
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = original.PropertyId,
			ReservationPublicId = original.ReservationPublicId,
			EntryType = original.EntryType,
			Direction = original.Direction == LedgerDirection.In ? LedgerDirection.Out : LedgerDirection.In,
			PaymentMode = original.PaymentMode,
			Source = original.Source,
			NetAmount = original.NetAmount,
			VatAmount = original.VatAmount,
			VatRate = original.VatRate,
			Currency = original.Currency,
			CustomerPublicId = original.CustomerPublicId,
			RecordedByUserId = recordedBy,
			OccurredAt = occurredAt,
			StayFrom = original.StayFrom,
			StayTo = original.StayTo,
			ReversedEntryId = original.Id,
			Note = original.Note,
			BookingNumberSnapshot = original.BookingNumberSnapshot,
			SpotLabelsSnapshot = original.SpotLabelsSnapshot,
			CustomerNameSnapshot = original.CustomerNameSnapshot,
		};

	public bool IsReversal => ReversedEntryId is not null;

	/// <summary>
	/// Metà di uno spostamento di incassato fra due prenotazioni («Dividi conto»): uscita da una, entrata nell'altra, con lo
	/// stesso metodo e tipo (acconto o saldo). Non è un movimento di cassa e non si annulla da solo.
	/// </summary>
	public static LedgerEntry SplitTransfer(
		Guid propertyId, Guid reservationId, decimal amount, PaymentMode? mode, bool isDeposit, LedgerDirection direction, Guid? customerId,
		Guid? recordedBy, DateTime occurredAt, EntryLabels? labels = null)
	{
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		return new LedgerEntry
		{
			PublicId = Guid.CreateVersion7(),
			PropertyId = propertyId,
			ReservationPublicId = reservationId,
			BookingNumberSnapshot = labels?.BookingNumber,
			SpotLabelsSnapshot = labels?.SpotLabels,
			CustomerNameSnapshot = labels?.CustomerName,
			EntryType = isDeposit ? LedgerEntryType.Deposit : LedgerEntryType.Payment,
			Direction = direction,
			PaymentMode = mode,
			Source = LedgerSource.ReservationSplit,
			NetAmount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
			Currency = "EUR",
			CustomerPublicId = customerId,
			RecordedByUserId = recordedBy,
			OccurredAt = occurredAt,
		};
	}

	/// <summary>Importo con il segno del verso: positivo se entra, negativo se esce.</summary>
	public decimal SignedAmount => Direction == LedgerDirection.In ? NetAmount + VatAmount : -(NetAmount + VatAmount);
}

/// <summary>Numero, postazioni e cliente della prenotazione copiati sul movimento.</summary>
public sealed record EntryLabels(string? BookingNumber, string? SpotLabels, string? CustomerName)
{
	public static readonly EntryLabels None = new(null, null, null);
}
