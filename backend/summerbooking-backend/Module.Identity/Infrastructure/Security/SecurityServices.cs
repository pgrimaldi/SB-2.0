using System.Security.Cryptography;
using System.Text;
using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Module.Identity.Application;
using Module.Identity.Application.Abstractions;
using Module.Identity.Application.Dtos;
using Module.Identity.Domain.Entities;
using Npgsql;
using Shared.Infrastructure;
using Shared.Security;

namespace Module.Identity.Infrastructure.Security;

public sealed class SecureTokenGenerator : ISecureTokenGenerator
{
	public string NewOpaqueToken() => Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));

	public string NewNumericCode(int digits)
	{
		var max = (int)Math.Pow(10, digits);
		return RandomNumberGenerator.GetInt32(0, max).ToString().PadLeft(digits, '0');
	}

	public string Hash(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

	public bool FixedTimeEquals(string hashA, string hashB)
		=> CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(hashA), Encoding.ASCII.GetBytes(hashB));
}

/// <summary>
/// Contatori a DB in una transazione propria (scope e DbContext nuovi): il conteggio non dipende dalle modifiche in corso del
/// chiamante e resta anche se il chiamante poi fallisce. La riga si blocca prima dell'incremento, così i tentativi paralleli
/// contano tutti; la prima riga di una chiave nasce con l'inserimento e, se due richieste la creano insieme, la seconda
/// trova il vincolo unico e riprova sulla riga dell'altra.
/// </summary>
public sealed class DbAttemptThrottle : IAttemptThrottle
{
	private const int MaxInsertRetries = 3;

	private readonly IServiceScopeFactory _scopes;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<DbAttemptThrottle> _logger;

	public DbAttemptThrottle(IServiceScopeFactory scopes, IDateTimeProvider clock, ILogger<DbAttemptThrottle> logger)
	{
		_scopes = scopes;
		_clock = clock;
		_logger = logger;
	}

	public async Task<TimeSpan> GetRemainingBlockAsync(IReadOnlyCollection<string> keys, CancellationToken ct = default)
	{
		await using var scope = _scopes.CreateAsyncScope();
		var db = scope.ServiceProvider.GetRequiredService<DbContext>();
		var now = _clock.UtcNow;
		var blocked = await db.AuthThrottles.AsNoTracking()
			.Where(t => keys.Contains(t.Key) && t.BlockedUntil != null && t.BlockedUntil > now)
			.Select(t => t.BlockedUntil!.Value)
			.ToListAsync(ct);
		return blocked.Count == 0 ? TimeSpan.Zero : blocked.Max() - now;
	}

	public async Task<TimeSpan> RegisterFailureAsync(string key, ThrottlePolicy policy, CancellationToken ct = default)
	{
		for (var attempt = 1; ; attempt++)
		{
			await using var scope = _scopes.CreateAsyncScope();
			var db = scope.ServiceProvider.GetRequiredService<DbContext>();
			var now = _clock.UtcNow;
			await using var tx = await db.Database.BeginTransactionAsync(ct);
			var row = await db.AuthThrottles.Where(t => t.Key == key).ForUpdate().FirstOrDefaultAsync(ct);
			if (row is null)
			{
				row = AuthThrottle.Create(key, now);
				db.AuthThrottles.Add(row);
			}

			row.RegisterFailure(now, policy.FreeAttempts, policy.Window, policy.BaseDelay, policy.MaxDelay);
			try
			{
				await db.SaveChangesAsync(ct);
				await tx.CommitAsync(ct);
				var block = row.RemainingBlock(now);
				if (block > TimeSpan.Zero && policy.BlockedEvent is not null)
					_logger.LogWarning(SecurityEvents.LogTemplate, policy.BlockedEvent, KeyScope(key));
				return block;
			}
			catch (DbUpdateException ex) when (attempt < MaxInsertRetries && IsUniqueViolation(ex))
			{
				// Un'altra richiesta ha creato la riga nel frattempo: si riprova bloccando quella.
			}
		}
	}

	public async Task ResetAsync(string key, CancellationToken ct = default)
	{
		await using var scope = _scopes.CreateAsyncScope();
		var db = scope.ServiceProvider.GetRequiredService<DbContext>();
		await using var tx = await db.Database.BeginTransactionAsync(ct);
		var row = await db.AuthThrottles.Where(t => t.Key == key).ForUpdate().FirstOrDefaultAsync(ct);
		if (row is null)
			return;
		row.Reset();
		await db.SaveChangesAsync(ct);
		await tx.CommitAsync(ct);
	}

	private static bool IsUniqueViolation(DbUpdateException ex)
		=> ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };

	// Solo il tipo di contatore («login», «forgot», ...): il resto della chiave contiene email e indirizzi.
	private static string KeyScope(string key)
		=> key.IndexOf(':') is var colon and > 0 ? key[..colon] : "unknown";
}

/// <summary>Stato d'accesso degli account in memoria del processo, con durata breve da configurazione.</summary>
public sealed class MemoryAccountAccessStateCache : IAccountAccessStateCache
{
	private readonly IMemoryCache _cache;
	private readonly IdentityAuthOptions _options;

	public MemoryAccountAccessStateCache(IMemoryCache cache, IOptions<IdentityAuthOptions> options)
	{
		_cache = cache;
		_options = options.Value;
	}

	public bool TryGet(Guid userId, out AccountAccessState? state)
	{
		if (_cache.TryGetValue(CacheKey(userId), out Entry? entry))
		{
			state = entry!.State;
			return true;
		}
		state = null;
		return false;
	}

	public void Set(Guid userId, AccountAccessState? state)
	{
		if (_options.AccessTokenCheckSeconds <= 0)
			return;
		_cache.Set(CacheKey(userId), new Entry(state), TimeSpan.FromSeconds(_options.AccessTokenCheckSeconds));
	}

	public void Invalidate(Guid userId) => _cache.Remove(CacheKey(userId));

	private static string CacheKey(Guid userId) => "identity:access-state:" + userId.ToString("N");

	// Contenitore: anche «account inesistente» (null) è un risultato da tenere in cache.
	private sealed record Entry(AccountAccessState? State);
}

/// <summary>Codici monouso in memoria del processo: con più istanze ognuna conta per sé.</summary>
public sealed class MemoryReplayGuard : IReplayGuard
{
	private readonly IMemoryCache _cache;
	private readonly object _lock = new();

	public MemoryReplayGuard(IMemoryCache cache) => _cache = cache;

	public bool TryConsume(string id, TimeSpan window)
	{
		lock (_lock)
		{
			var key = "identity:replay:" + id;
			if (_cache.TryGetValue(key, out _))
				return false;
			_cache.Set(key, true, window);
			return true;
		}
	}
}
