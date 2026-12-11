using Shared.Contracts;

namespace Module.Identity.Domain.Entities;

/// <summary>
/// Contatore dei tentativi falliti per una chiave (utente+IP, utente, sfide OTP, client partner). Sta a DB e non in memoria
/// perché il conteggio deve valere per tutte le istanze e sopravvivere ai riavvii. Nessun soft-delete: righe tecniche che,
/// passata la finestra dall'ultimo fallimento, non servono più e si possono cancellare in base a last_failure_at.
/// </summary>
public sealed class AuthThrottle : IAuditable
{
	public long Id { get; private set; }
	public string Key { get; private set; } = null!;
	public int FailureCount { get; private set; }
	public DateTime LastFailureAt { get; private set; }
	public DateTime? BlockedUntil { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }

	private AuthThrottle() { }

	public static AuthThrottle Create(string key, DateTime now)
	{
		if (string.IsNullOrWhiteSpace(key))
			throw new ArgumentException("La chiave è obbligatoria.", nameof(key));
		return new AuthThrottle { Key = key, LastFailureAt = now };
	}

	/// <summary>Attesa ancora da rispettare; zero se la chiave è libera.</summary>
	public TimeSpan RemainingBlock(DateTime now) => BlockedUntil is { } until && until > now ? until - now : TimeSpan.Zero;

	/// <summary>
	/// Un fallimento in più. Il conteggio riparte quando non ci sono stati fallimenti per tutta la finestra; oltre i tentativi
	/// liberi ogni fallimento impone un'attesa che raddoppia fino al massimo (con base uguale al massimo diventa un blocco fisso).
	/// </summary>
	public void RegisterFailure(DateTime now, int freeAttempts, TimeSpan window, TimeSpan baseDelay, TimeSpan maxDelay)
	{
		if (now - LastFailureAt > window)
			FailureCount = 0;

		FailureCount++;
		LastFailureAt = now;

		var over = FailureCount - freeAttempts;
		if (over <= 0)
			return;

		// L'esponente è limitato perché il raddoppio superi comunque il massimo senza traboccare.
		var factor = Math.Pow(2, Math.Min(over - 1, 30));
		var delay = TimeSpan.FromSeconds(Math.Min(baseDelay.TotalSeconds * factor, maxDelay.TotalSeconds));
		BlockedUntil = now + delay;
	}

	public void Reset()
	{
		FailureCount = 0;
		BlockedUntil = null;
	}
}
