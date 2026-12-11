using Module.Identity.Application.Abstractions;
using Module.Identity.Application.Dtos;
using Shared.Security;

namespace Module.Identity.Application.Services;

/// <summary>
/// Confronta i claim del token con lo stato attuale dell'account, letto con una proiezione leggera e tenuto in cache per poco:
/// la validazione avviene a ogni richiesta autenticata.
/// </summary>
public sealed class AccessTokenValidator : IAccessTokenValidator
{
	private readonly IAccountRepository _accounts;
	private readonly IAccountAccessStateCache _cache;

	public AccessTokenValidator(IAccountRepository accounts, IAccountAccessStateCache cache)
	{
		_accounts = accounts;
		_cache = cache;
	}

	public async Task<bool> IsValidAsync(Guid userId, string? role, Guid? propertyId, DateTimeOffset issuedAt, CancellationToken ct = default)
	{
		var state = await GetStateAsync(userId, ct);
		return state is not null
			&& string.Equals(state.RoleCode, role, StringComparison.Ordinal)
			&& state.PropertyId == propertyId
			&& IssuedAfterRevocation(state, issuedAt);
	}

	public async Task<bool> IsImpersonatorValidAsync(Guid impersonatorUserId, DateTimeOffset issuedAt, CancellationToken ct = default)
	{
		var state = await GetStateAsync(impersonatorUserId, ct);
		return state is not null && state.RoleCode == RoleCodes.SystemAdmin && IssuedAfterRevocation(state, issuedAt);
	}

	private async Task<AccountAccessState?> GetStateAsync(Guid userId, CancellationToken ct)
	{
		if (_cache.TryGet(userId, out var cached))
			return cached;
		var state = await _accounts.GetAccessStateAsync(userId, ct);
		_cache.Set(userId, state);
		return state;
	}

	/// <summary>
	/// Il claim iat è in secondi interi: la revoca si tronca allo stesso modo, così la sessione aperta subito dopo una revoca
	/// (cambio password) resta valida.
	/// </summary>
	private static bool IssuedAfterRevocation(AccountAccessState state, DateTimeOffset issuedAt)
	{
		if (state.AccessTokensRevokedAt is not { } revokedAt)
			return true;
		var revokedSeconds = new DateTimeOffset(DateTime.SpecifyKind(revokedAt, DateTimeKind.Utc)).ToUnixTimeSeconds();
		return issuedAt.ToUnixTimeSeconds() >= revokedSeconds;
	}
}
