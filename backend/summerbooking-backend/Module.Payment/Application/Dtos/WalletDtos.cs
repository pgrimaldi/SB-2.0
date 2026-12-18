namespace Module.Payment.Application.Dtos;

/// <summary>Campi ordinabili e filtrabili dell'elenco delle tessere.</summary>
public static class PrepaidCardTableFields
{
	public const string CardNumber = "cardNumber";
	public const string Balance = "balance";
	public const string OpenedAt = "openedAt";
	public const string LastMovementAt = "lastMovementAt";

	/// <summary>Filtro: <c>true</c> solo tessere con credito, <c>false</c> solo a zero o in negativo.</summary>
	public const string WithCredit = "withCredit";

	public static readonly string[] Sortable = [CardNumber, Balance, OpenedAt, LastMovementAt];
	public static readonly string[] Filters = [WithCredit];
}

/// <summary>Una tessera prepagata nell'elenco.</summary>
public sealed record PrepaidCardRowDto(
	Guid Id, string CardNumber, Guid CustomerId, string? CustomerName, decimal Balance, DateTime OpenedAt, DateTime? LastMovementAt);

/// <summary>Una tessera con i suoi movimenti, dal più recente.</summary>
/// <param name="Email">Email del titolare: serve per usarla online e per mandarla.</param>
public sealed record PrepaidCardDto(
	Guid Id, string CardNumber, Guid CustomerId, string? CustomerName, string? Email, decimal Balance, DateTime OpenedAt, DateTime? LastMovementAt,
	IReadOnlyList<PrepaidCardMovementDto> Movements);

/// <summary>Un movimento della tessera: <c>Amount</c> positivo per il credito, negativo per l'addebito.</summary>
/// <param name="Source">top_up (ricarica), service_consumption (addebito), resale_credit_earned (sharing), reversal (annullo)…</param>
/// <param name="Reversible">Addebito che si può ancora annullare.</param>
public sealed record PrepaidCardMovementDto(
	Guid Id, string Source, decimal Amount, decimal BalanceAfter, DateTime OccurredAt, IReadOnlyList<PrepaidCardItemDto> Items, bool Reversible);

public sealed record PrepaidCardItemDto(string Description, int Quantity, decimal UnitPrice, decimal LineTotal);

/// <summary>Nuova tessera per un cliente dello stabilimento.</summary>
public sealed record OpenPrepaidCardRequest(Guid CustomerId);

/// <summary>Ricarica: è un incasso, con metodo, giorno e nota come gli altri.</summary>
/// <param name="Mode">Metodo (quelli che si scelgono a mano); null = nessun metodo.</param>
/// <param name="Date">Giorno dell'incasso; null = oggi.</param>
public sealed record TopUpRequest(decimal Amount, string? Mode, DateOnly? Date, string? Note);

/// <summary>Addebito dal gestionale (servizi, bar): un importo con una descrizione, oppure le voci acquistate.</summary>
/// <param name="Amount">Totale da scalare; con le voci deve coincidere con la loro somma.</param>
public sealed record ChargeRequest(decimal Amount, string? Description, IReadOnlyList<ChargeItemRequest>? Items);

public sealed record ChargeItemRequest(string Description, int Quantity, decimal UnitPrice, Guid? SaleItemId);

/// <summary>Eliminazione: con credito residuo serve la conferma, il credito si perde.</summary>
public sealed record DeletePrepaidCardRequest(bool Confirm);

/// <summary>Tessera vista dal cliente nella sua area.</summary>
public sealed record MyPrepaidCardDto(
	Guid Id, Guid PropertyId, string CardNumber, decimal Balance, DateTime? LastMovementAt, IReadOnlyList<PrepaidCardMovementDto> Movements);
