using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Primitives;

namespace Boot.Web;

/// <summary>
/// Alcuni proxy (l'HTTP API di API Gateway) non mandano X-Forwarded-For, che per loro è un header riservato, ma l'header
/// standard <c>Forwarded</c> (RFC 7239). Se la richiesta arriva da una rete fidata e manca X-Forwarded-For, i valori
/// <c>for</c> e <c>proto</c> vengono ricopiati negli header X-Forwarded-*, che poi il middleware di ASP.NET applica con le
/// solite regole di fiducia. Va registrato subito prima di <c>UseForwardedHeaders</c>.
/// </summary>
public sealed class ForwardedHeaderTranslation
{
	private const string ForwardedHeader = "Forwarded";

	private readonly RequestDelegate _next;
	private readonly ForwardedHeadersOptions _options;

	public ForwardedHeaderTranslation(RequestDelegate next, IOptions<ForwardedHeadersOptions> options)
	{
		_next = next;
		_options = options.Value;
	}

	public Task InvokeAsync(HttpContext context)
	{
		var headers = context.Request.Headers;
		if (_options.ForwardedHeaders != ForwardedHeaders.None
			&& headers.TryGetValue(ForwardedHeader, out var forwarded)
			&& !headers.ContainsKey(_options.ForwardedForHeaderName)
			&& context.Connection.RemoteIpAddress is { } remote
			&& IsTrusted(remote))
		{
			var (forList, protoList) = Parse(forwarded);
			if (forList.Count > 0)
				headers[_options.ForwardedForHeaderName] = string.Join(", ", forList);
			// Il proto vale solo insieme al for: il middleware li abbina elemento per elemento.
			if (forList.Count > 0 && protoList.Count == forList.Count && !headers.ContainsKey(_options.ForwardedProtoHeaderName))
				headers[_options.ForwardedProtoHeaderName] = string.Join(", ", protoList);
		}
		return _next(context);
	}

	private bool IsTrusted(System.Net.IPAddress remote)
	{
		if (remote.IsIPv4MappedToIPv6)
			remote = remote.MapToIPv4();
		return _options.KnownProxies.Contains(remote) || _options.KnownIPNetworks.Any(n => n.Contains(remote));
	}

	/// <summary>
	/// Un elemento per proxy attraversato, separati da virgole; in ciascuno coppie <c>chiave=valore</c> separate da punto e
	/// virgola, con valori anche fra virgolette (<c>for="[2001:db8::1]:4711"</c>).
	/// </summary>
	internal static (List<string> For, List<string> Proto) Parse(StringValues values)
	{
		var forList = new List<string>();
		var protoList = new List<string>();
		foreach (var value in values)
		{
			if (string.IsNullOrEmpty(value))
				continue;
			foreach (var element in value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
			{
				string? forValue = null, protoValue = null;
				foreach (var pair in element.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
				{
					var eq = pair.IndexOf('=');
					if (eq <= 0)
						continue;
					var key = pair[..eq].Trim();
					var val = pair[(eq + 1)..].Trim().Trim('"');
					if (key.Equals("for", StringComparison.OrdinalIgnoreCase))
						forValue = val;
					else if (key.Equals("proto", StringComparison.OrdinalIgnoreCase))
						protoValue = val;
				}
				if (string.IsNullOrEmpty(forValue))
					continue;
				forList.Add(forValue);
				protoList.Add(protoValue ?? string.Empty);
			}
		}
		if (protoList.Any(string.IsNullOrEmpty))
			protoList.Clear();
		return (forList, protoList);
	}
}
