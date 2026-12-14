using Module.Identity.Application.Abstractions;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;

namespace Module.Identity.Application.Services;

/// <summary>
/// Link di reset password legati all'indirizzo a cui sono partiti: un link vale solo finché l'account ha ancora
/// quell'email, così chi controllava la casella vecchia non riprende l'account dopo il cambio.
/// </summary>
public sealed class PasswordResetLinks
{
	private readonly IAuthChallengeRepository _challenges;

	public PasswordResetLinks(IAuthChallengeRepository challenges) => _challenges = challenges;

	/// <summary>Annulla i link ancora aperti dell'account; il salvataggio lo fa chi chiama.</summary>
	public async Task InvalidateOpenAsync(Account account, DateTime now, CancellationToken ct = default)
	{
		foreach (var open in await _challenges.ListOpenAsync(account.Id, AuthChallengePurpose.PasswordReset, ct))
			open.Invalidate(AuthChallengeInvalidation.Superseded, now);
	}

	/// <summary>
	/// Cambia l'email dell'account e, se l'indirizzo è davvero un altro, annulla i link mandati al vecchio.
	/// </summary>
	/// <returns>True se l'indirizzo è cambiato.</returns>
	public async Task<bool> ChangeEmailAsync(Account account, string email, DateTime now, CancellationToken ct = default)
	{
		if (!account.ChangeEmail(email))
			return false;
		await InvalidateOpenAsync(account, now, ct);
		return true;
	}

	/// <summary>Il link è partito verso l'email attuale dell'account (senza distinguere maiuscole e minuscole).</summary>
	public static bool IsForCurrentEmail(AuthChallenge challenge, Account account)
		=> string.Equals(challenge.DeliveryTarget?.Trim(), account.Email, StringComparison.OrdinalIgnoreCase);
}
