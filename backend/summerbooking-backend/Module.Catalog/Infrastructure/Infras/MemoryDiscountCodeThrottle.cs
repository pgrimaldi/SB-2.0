using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using Module.Catalog.Application.Abstractions;

namespace Module.Catalog.Infrastructure.Infras;

/// <summary>
/// Contatore in memoria del processo: con più istanze ognuna conta per sé, e il freno va spostato su una cache condivisa.
/// </summary>
public sealed class MemoryDiscountCodeThrottle : IDiscountCodeThrottle
{
	private readonly IMemoryCache _cache;
	private readonly DiscountCodeThrottleOptions _options;

	public MemoryDiscountCodeThrottle(IMemoryCache cache, IOptions<DiscountCodeThrottleOptions> options)
	{
		_cache = cache;
		_options = options.Value;
	}

	public bool IsLocked(string clientIp)
		=> _cache.TryGetValue(CacheKey(clientIp), out Counter? counter) && counter!.Count >= _options.MaxFailures;

	public void RegisterFailure(string clientIp)
	{
		var counter = _cache.GetOrCreate(CacheKey(clientIp), entry =>
		{
			entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(_options.WindowMinutes);
			entry.Size = 1;
			return new Counter();
		})!;
		Interlocked.Increment(ref counter.Count);
	}

	private static string CacheKey(string clientIp) => "catalog:discount-code:" + clientIp;

	private sealed class Counter
	{
		public int Count;
	}
}
