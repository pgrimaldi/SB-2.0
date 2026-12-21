using Module.Payment.Domain.Enums;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Registro degli eventi webhook ricevuti dai gateway di pagamento, con la chiave di idempotenza
/// (provider, external_event_id) che impedisce di elaborare due volte lo stesso evento.
/// </summary>
/// <remarks>
/// Tabella generica per provider/evento. L'unicita' e' a schema, quindi
/// l'inserimento puo' essere un INSERT ... ON CONFLICT DO NOTHING: la corsa la arbitra PostgreSQL.
/// Eventi nuovi (rimborsi, dispute, aggiornamenti account Connect) non richiedono una tabella
/// dedicata ne' un cambio di schema.
/// </remarks>
public sealed class WebhookEvent
{
	/// <summary>Tentativi di elaborazione prima di lasciare l'evento fallito, da esaminare a mano.</summary>
	public const short MaxAttempts = 8;

	public long Id { get; private set; }
	public WebhookProvider Provider { get; private set; }
	public string ExternalEventId { get; private set; } = null!;
	public string EventType { get; private set; } = null!;
	public Guid? PropertyId { get; private set; }

	/// <summary>Conto Stripe collegato da cui arriva l'evento; null per gli eventi della piattaforma.</summary>
	public string? AccountId { get; private set; }

	public string Payload { get; private set; } = null!;
	public WebhookProcessingStatus ProcessingStatus { get; private set; }
	public short AttemptCount { get; private set; }
	public string? FailureReason { get; private set; }
	public DateTime ReceivedAt { get; private set; }
	public DateTime? ProcessedAt { get; private set; }

	/// <summary>Prossimo tentativo dopo un errore.</summary>
	public DateTime? NextAttemptAt { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }

	private WebhookEvent() { }   // per il materializzatore di EF Core

	public static WebhookEvent Receive(string eventId, string type, string? accountId, string payload, DateTime now) => new()
	{
		Provider = WebhookProvider.Stripe,
		ExternalEventId = eventId,
		EventType = type,
		AccountId = accountId,
		Payload = payload,
		ProcessingStatus = WebhookProcessingStatus.Received,
		ReceivedAt = now,
		CreatedAt = now,
		UpdatedAt = now,
	};

	public void Processed(Guid? propertyId, bool handled, DateTime now)
	{
		PropertyId = propertyId ?? PropertyId;
		ProcessingStatus = handled ? WebhookProcessingStatus.Processed : WebhookProcessingStatus.Ignored;
		AttemptCount++;
		ProcessedAt = now;
		UpdatedAt = now;
		FailureReason = null;
		NextAttemptAt = null;
	}

	/// <summary>Elaborazione fallita: si riprova più tardi, ogni volta aspettando di più.</summary>
	public void Failed(string reason, DateTime now)
	{
		AttemptCount++;
		UpdatedAt = now;
		ProcessingStatus = WebhookProcessingStatus.Failed;
		FailureReason = reason.Length > 2000 ? reason[..2000] : reason;
		NextAttemptAt = AttemptCount >= MaxAttempts ? null : now.AddMinutes(Math.Pow(2, AttemptCount));
	}
}
