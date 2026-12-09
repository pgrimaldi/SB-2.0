using Microsoft.AspNetCore.Http;
using Shared.Contracts.Errors;

namespace BuildingBlocks.Infrastructure.Http;

/// <summary>
/// Header del controllo di versione per gli endpoint: <c>If-Match</c> in ingresso (<c>"v"</c> o <c>W/"v"</c>),
/// <c>ETag</c> in uscita.
/// </summary>
public static class VersionHeaders
{
	/// <exception cref="DomainException">428 <c>resource.precondition_required</c> se l'header manca o è vuoto.</exception>
	public static string RequiredIfMatch(HttpRequest request)
		=> OptionalIfMatch(request) ?? throw DomainException.PreconditionRequired(CommonErrorCodes.PreconditionRequired);

	/// <summary>Versione in <c>If-Match</c>, oppure null se l'header manca o è vuoto.</summary>
	public static string? OptionalIfMatch(HttpRequest request)
	{
		var raw = request.Headers.IfMatch.ToString().Trim();
		if (raw.StartsWith("W/", StringComparison.Ordinal))
			raw = raw[2..];
		raw = raw.Trim().Trim('"');
		return raw.Length == 0 || raw == "*" ? null : raw;
	}

	public static void SetETag(HttpResponse response, string version) => response.Headers.ETag = $"\"{version}\"";
}
