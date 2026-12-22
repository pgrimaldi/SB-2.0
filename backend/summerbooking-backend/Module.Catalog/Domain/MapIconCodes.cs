using Module.Catalog.Domain.Enums;

namespace Module.Catalog.Domain;

/// <summary>
/// Nomi fissi di sfondi e icone con cui il gestionale sceglie la grafica della mappa: ognuno corrisponde a una voce del
/// catalogo delle icone (<c>catalog.map_icons.code</c>), che porta l'immagine per il sito pubblico e l'app. I nomi si
/// confrontano come sono scritti, maiuscole comprese.
/// </summary>
public static class MapIconCodes
{
	public const int MaxLength = 40;

	public static readonly IReadOnlyList<string> Backgrounds = ["BackgroundBeach", "BackgroundBoardwalk"];

	public static readonly IReadOnlyList<string> Umbrellas = ["Umbrella1", "Umbrella2"];

	/// <summary>Postazioni miste: valgono sia come icona libera sia come occupata degli articoli personalizzati.</summary>
	public static readonly IReadOnlyList<string> MixedSpots = Numbered("MixedSpot", 19);

	/// <summary>Postazioni libere: solo come icona libera degli articoli personalizzati.</summary>
	public static readonly IReadOnlyList<string> FreeSpots = Numbered("FreeSpot", 14);

	/// <summary>Postazioni occupate: solo come icona occupata degli articoli personalizzati.</summary>
	public static readonly IReadOnlyList<string> OccupiedSpots = Numbered("OccupiedSpot", 50);

	/// <summary>L'unica icona ammessa per l'ombrellone occupato.</summary>
	public const string UmbrellaOccupied = "MixedSpot1";

	public static readonly IReadOnlyList<string> All = [.. Backgrounds, .. Umbrellas, .. MixedSpots, .. FreeSpots, .. OccupiedSpots];

	private static readonly HashSet<string> AllSet = new(All, StringComparer.Ordinal);

	public static bool IsKnown(string? code) => code is not null && AllSet.Contains(code);

	/// <summary>Il nome come si salva e si confronta: senza spazi ai lati.</summary>
	public static string? Normalize(string? name) => name?.Trim();

	public static bool IsBackground(string? code) => code is not null && Backgrounds.Contains(code);

	public static bool IsUmbrellaFree(string? code) => code is not null && Umbrellas.Contains(code);

	public static bool IsUmbrellaOccupied(string? code) => code == UmbrellaOccupied;

	public static bool IsCustomArticleFree(string? code) => code is not null && (MixedSpots.Contains(code) || FreeSpots.Contains(code));

	public static bool IsCustomArticleOccupied(string? code) => code is not null && (MixedSpots.Contains(code) || OccupiedSpots.Contains(code));

	/// <summary>Categoria del catalogo in cui sta la voce con quel nome: gli sfondi fra i modelli, le icone fra gli ombrelloni.</summary>
	public static MapIconCategoryCode CategoryOf(string code) => IsBackground(code) ? MapIconCategoryCode.Template : MapIconCategoryCode.Umbrella;

	private static IReadOnlyList<string> Numbered(string prefix, int count)
		=> Enumerable.Range(1, count).Select(i => $"{prefix}{i}").ToList();
}
