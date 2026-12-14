using BuildingBlocks.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Module.Catalog.Domain.Enums;

namespace Module.Catalog.Infrastructure.Infras;

/// <summary>
/// All'avvio controlla che ogni origine dei file di Catalog abbia il suo indirizzo pubblico in
/// <c>Storage:PublicBaseUrls</c>: le origini dei file salvati e quella dei caricamenti nuovi. Un'origine senza
/// indirizzo darebbe a tutti i suoi file il link <c>null</c>, quindi l'host non parte e il log dice quali mancano.
/// <c>external</c> non serve: il percorso è già il link intero.
/// </summary>
public sealed class MediaOriginsCheck : IHostedService
{
	private readonly IServiceScopeFactory _scopes;
	private readonly PublicFileUrlResolver _resolver;
	private readonly string _uploadOrigin;

	public MediaOriginsCheck(IServiceScopeFactory scopes, PublicFileUrlResolver resolver, string uploadOrigin)
	{
		_scopes = scopes;
		_resolver = resolver;
		_uploadOrigin = uploadOrigin;
	}

	public async Task StartAsync(CancellationToken cancellationToken)
	{
		await using var scope = _scopes.CreateAsyncScope();
		var db = scope.ServiceProvider.GetRequiredService<DbContext>();
		var stored = await db.MediaAssets.IgnoreQueryFilters()
			.Select(m => m.Ref.Origin).Distinct().ToListAsync(cancellationToken);

		var missing = stored
			.Where(o => o != MediaOrigin.External)
			.Select(MediaOrigins.Code)
			.Append(_uploadOrigin)
			.Where(code => code != PublicFileUrlResolver.ExternalOrigin
				&& (!_resolver.Origins.TryGetValue(code, out var baseUrl) || string.IsNullOrWhiteSpace(baseUrl)))
			.Distinct()
			.ToList();
		if (missing.Count > 0)
			throw new InvalidOperationException(
				$"Storage:PublicBaseUrls non ha l'indirizzo delle origini {string.Join(", ", missing)}: i loro file non avrebbero un link.");
	}

	public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
