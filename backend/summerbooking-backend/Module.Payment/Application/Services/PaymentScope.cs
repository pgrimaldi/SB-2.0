using Module.Payment.Domain;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;

namespace Module.Payment.Application.Services;

/// <summary>Stabilimento, utente e orologio della richiesta, con le regole di visibilità per ruolo.</summary>
public sealed class PaymentScope
{
	private readonly ICurrentUser _user;
	private readonly IDateTimeProvider _clock;

	public PaymentScope(ICurrentUser user, IDateTimeProvider clock)
	{
		_user = user;
		_clock = clock;
	}

	public Guid PropertyId => _user.PropertyId ?? throw DomainException.Forbidden(PaymentErrors.PropertyRequired);
	public Guid? UserId => _user.UserId;
	public DateTime UtcNow => _clock.UtcNow;

	/// <summary>Oggi nel calendario italiano.</summary>
	public DateOnly Today => DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow));

	/// <summary>L'utente «user1» vede soltanto i movimenti con un metodo indicato.</summary>
	public bool OnlyWithMode => _user.Role == RoleCodes.User1;

	/// <summary>Il cassiere giornaliero vede soltanto i movimenti di oggi.</summary>
	public bool OnlyToday => _user.Role == RoleCodes.DailyCashOperator;

	/// <summary>
	/// Momento contabile di un incasso del giorno scelto dal gestore: adesso se è oggi, altrimenti mezzogiorno di quel
	/// giorno in Italia (così resta nello stesso giorno anche con il cambio dell'ora legale).
	/// </summary>
	public DateTime OccurredAt(DateOnly? day)
		=> day is not { } d || d == Today ? UtcNow : ItalianTime.ToUtc(d.ToDateTime(new TimeOnly(12, 0)));

	/// <summary>Primo istante UTC di un giorno italiano.</summary>
	public static DateTime StartOfDay(DateOnly day) => ItalianTime.ToUtc(day.ToDateTime(TimeOnly.MinValue));
}

/// <summary>Voci del registro scritte da Payment.</summary>
public sealed class PaymentAudit
{
	private readonly IAuditTrail _audit;

	public PaymentAudit(IAuditTrail audit) => _audit = audit;

	public Task RecordAsync(
		string action, Guid propertyId, string targetType, Guid? targetId, IReadOnlyDictionary<string, object?>? metadata,
		string? bookingNumber = null, string? spotLabel = null, AuditCategory category = AuditCategory.Operator, CancellationToken ct = default)
		=> _audit.RecordAsync(new AuditEntry(
			category, AuditActionCodes.Payment.Module, action, PropertyId: propertyId, TargetType: targetType, TargetId: targetId,
			Metadata: metadata, BookingNumberSnapshot: bookingNumber, SpotLabelSnapshot: spotLabel), ct);
}
