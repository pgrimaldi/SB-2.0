using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Security;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Lettura degli snapshot di configurazione per gli endpoint: quello dello stabilimento del token, quelli pubblici (vetrina e
/// mappa) per slug, e la rigenerazione a mano del systemadmin. Uno snapshot che manca si costruisce al volo.
/// </summary>
/// <remarks>
/// Lo snapshot dello stabilimento chiede lo stesso permesso delle API da cui è costruito: l'endpoint richiede solo la
/// lettura del catalogo, quindi senza questo controllo un ruolo con quel solo permesso leggerebbe dati riservati.
/// </remarks>
public sealed class SnapshotReadService
{
	private static readonly ConfigSnapshotKind[] PublicKinds = [ConfigSnapshotKind.PublicShowcase, ConfigSnapshotKind.BeachMap];

	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly IConfigSnapshotRepository _snapshots;
	private readonly IPublicCatalogRepository _publicCatalog;
	private readonly IPropertyRepository _properties;
	private readonly ConfigSnapshotService _rebuild;

	public SnapshotReadService(
		CurrentProperty property, ICurrentUser user, IConfigSnapshotRepository snapshots, IPublicCatalogRepository publicCatalog,
		IPropertyRepository properties, ConfigSnapshotService rebuild)
	{
		_property = property;
		_user = user;
		_snapshots = snapshots;
		_publicCatalog = publicCatalog;
		_properties = properties;
		_rebuild = rebuild;
	}

	public async Task<SnapshotContent> GetAsync(string kind, CancellationToken ct = default)
	{
		var parsed = ParseKind(kind);
		if (!_user.HasPermission(RequiredPermission(parsed)))
			throw DomainException.Forbidden(CommonErrorCodes.Forbidden);
		var snapshot = await ServeAsync(await _property.IdAsync(ct), parsed, ct);
		return parsed == ConfigSnapshotKind.PropertyManagementConfig && !_user.HasPermission(Permissions.RevenueManage)
			? WithoutRevenue(snapshot)
			: snapshot;
	}

	/// <summary>Permesso delle API da cui lo snapshot prende i dati.</summary>
	public static string RequiredPermission(ConfigSnapshotKind kind) => kind switch
	{
		ConfigSnapshotKind.AgreementCatalog => Permissions.AgreementsManage,
		ConfigSnapshotKind.PropertyManagementConfig or ConfigSnapshotKind.BeachMap or ConfigSnapshotKind.PublicShowcase
			or ConfigSnapshotKind.PriceCatalog or ConfigSnapshotKind.ServicesCatalog => Permissions.CatalogRead,
		_ => throw DomainException.NotFound(CatalogErrors.SnapshotNotFound),
	};

	/// <summary>
	/// Lo snapshot salvato è uno solo per stabilimento e contiene le impostazioni revenue: a chi non le può vedere si
	/// serve una copia senza quel blocco, con l'ETag calcolato sulla copia. Così un 304 non conferma mai al client una
	/// versione diversa da quella che gli spetta, anche se in cache ha quella completa.
	/// </summary>
	private static SnapshotContent WithoutRevenue(SnapshotContent snapshot)
	{
		if (JsonNode.Parse(snapshot.Payload) is not JsonObject root || root["data"] is not JsonObject data
			|| !data.Remove(ConfigSnapshotBuilder.ManagementRevenueField))
			return snapshot;
		var payload = root.ToJsonString();
		return new SnapshotContent(payload, ETagOf(SHA256.HashData(Encoding.UTF8.GetBytes(payload))));
	}

	/// <summary>Solo vetrina e mappa, solo per gli stabilimenti pubblicati.</summary>
	public async Task<SnapshotContent> GetPublicAsync(string slug, string kind, CancellationToken ct = default)
	{
		var parsed = ParseKind(kind);
		if (!PublicKinds.Contains(parsed))
			throw DomainException.NotFound(CatalogErrors.SnapshotNotFound);
		var row = await _publicCatalog.FindPublishedBySlugAsync(slug.Trim().ToLowerInvariant(), ct)
			?? throw DomainException.NotFound(CatalogErrors.BathhouseNotFound);
		return await ServeAsync(row.PropertyId, parsed, ct);
	}

	public async Task<SnapshotRebuildResult> RebuildAsync(RebuildSnapshotsRequest request, CancellationToken ct = default)
	{
		List<long>? ids = null;
		if (request.PropertyIds is { Count: > 0 })
		{
			ids = [];
			foreach (var id in request.PropertyIds)
				ids.Add(await _properties.FindIdAsync(id, ct) ?? throw DomainException.NotFound(CatalogErrors.PropertyNotFound));
		}
		var kinds = request.Kinds is { Count: > 0 } ? request.Kinds.Select(ParseKind).ToList() : ConfigSnapshotService.AllKinds.ToList();
		return await _rebuild.RebuildAsync(ids, kinds, request.OnlyMissing, ct);
	}

	private async Task<SnapshotContent> ServeAsync(long propertyId, ConfigSnapshotKind kind, CancellationToken ct)
	{
		var row = await _snapshots.FindAsync(propertyId, kind, ct);
		if (row is null)
		{
			await _rebuild.RebuildAsync([propertyId], [kind], ct: ct);
			row = await _snapshots.FindAsync(propertyId, kind, ct) ?? throw DomainException.NotFound(CatalogErrors.SnapshotNotFound);
		}
		return new SnapshotContent(row.Payload, ETagOf(row.ContentHash));
	}

	private static string ETagOf(byte[] hash) => $"\"{Convert.ToHexString(hash)[..16].ToLowerInvariant()}\"";

	private static ConfigSnapshotKind ParseKind(string kind)
		=> Codes.TryParse<ConfigSnapshotKind>(kind, out var parsed) ? parsed : throw DomainException.NotFound(CatalogErrors.SnapshotNotFound);
}
