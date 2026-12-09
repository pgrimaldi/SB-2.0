using System.Security.Cryptography;
using System.Text.Json;
using Shared.Contracts.Errors;

namespace BuildingBlocks.Application.Concurrency;

/// <summary>
/// Versione opaca dei dati che una pagina legge e poi salva: va in <c>version</c> nelle letture, torna in
/// <c>If-Match</c> nei salvataggi ed esce in <c>ETag</c>. Due forme:
/// <list type="bullet">
/// <item>dal numero di riga di PostgreSQL (<c>xmin</c>), quando il salvataggio scrive una riga sola e solo da lì;</item>
/// <item>dall'hash dei dati restituiti dalla lettura, quando il salvataggio scrive anche righe figlie o la riga cambia
/// per motivi estranei alla pagina. Le liste dentro i dati vanno passate già ordinate.</item>
/// </list>
/// </summary>
public static class VersionTag
{
	private static readonly JsonSerializerOptions HashJson = new() { WriteIndented = false };

	public static string FromRowVersion(uint rowVersion) => rowVersion.ToString(System.Globalization.CultureInfo.InvariantCulture);

	public static string FromHash<T>(T data)
	{
		var bytes = JsonSerializer.SerializeToUtf8Bytes(data, HashJson);
		var hash = SHA256.HashData(bytes);
		return Convert.ToBase64String(hash, 0, 12).TrimEnd('=').Replace('+', '-').Replace('/', '_');
	}

	/// <exception cref="DomainException">409 <c>resource.version_conflict</c> se le due versioni sono diverse.</exception>
	public static void EnsureMatches(string current, string expected)
	{
		if (!string.Equals(current, expected, StringComparison.Ordinal))
			throw DomainException.Conflict(CommonErrorCodes.VersionConflict);
	}
}
