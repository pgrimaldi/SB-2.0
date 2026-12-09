using System.Globalization;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Localization;

namespace Module.Catalog.Application.Services;

/// <summary>Conversioni e controlli comuni ai pannelli di Impostazioni › Servizi.</summary>
internal static class ServicePanelSupport
{
	private const string TimeFormat = "HH:mm";

	public static string Time(TimeOnly time) => time.ToString(TimeFormat, CultureInfo.InvariantCulture);

	public static string? Time(TimeOnly? time) => time is { } t ? Time(t) : null;

	public static TimeOnly? ParseTime(string? value) => Validators.PanelRules.Time(value);

	/// <summary>Il giorno UTC di una data del pannello.</summary>
	public static DateOnly? Day(DateTime? value)
		=> value is { } v ? DateOnly.FromDateTime(v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : v) : null;

	public static DateTime? UtcDay(DateOnly? day) => day?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

	public static short? Small(int? value) => value is { } v ? (short)v : null;

	/// <summary>Giorni ISO (1 = lunedì) dai giorni del dominio; vuoto resta vuoto.</summary>
	public static IReadOnlyList<int> Iso(IEnumerable<Weekday> days) => days.Select(d => (int)d + 1).Order().ToList();

	public static IReadOnlyList<Weekday> Weekdays(IEnumerable<int?>? days) => (days ?? []).OfType<int>().Select(d => (Weekday)(d - 1)).Distinct().ToList();

	public static Guid ParseId(string? id, string notFoundCode) => Guid.TryParse(id, out var guid) ? guid : throw DomainException.NotFound(notFoundCode);

	/// <summary>Lingua principale e testi: nome e descrizione della lingua principale, poi le altre lingue con il nome.</summary>
	public static (AppLanguage Language, string Name, string? Description, IReadOnlyDictionary<AppLanguage, (string Name, string? Description)> Others)
		Texts(string? defaultLanguage, IReadOnlyList<PanelTranslationDto?>? translations)
	{
		var language = SupportedLanguages.ParseOrDefault(defaultLanguage);
		var entries = (translations ?? []).OfType<PanelTranslationDto>()
			.Select(t => (Language: SupportedLanguages.ParseOrDefault(t.Language), t.ServiceName, t.Description)).ToList();
		var main = entries.First(e => e.Language == language);
		var others = entries.Where(e => e.Language != language && !string.IsNullOrWhiteSpace(e.ServiceName))
			.ToDictionary(e => e.Language, e => (e.ServiceName!.Trim(), ContentMapping.Clean(e.Description)));
		return (language, main.ServiceName!.Trim(), ContentMapping.Clean(main.Description), others);
	}

	/// <summary>Testi da leggere: la lingua principale, poi le traduzioni in ordine di lingua.</summary>
	public static IReadOnlyList<PanelTranslationDto> Texts(
		AppLanguage language, string name, string? description, IEnumerable<(AppLanguage Language, string Name, string? Description)> translations)
		=> new[] { new PanelTranslationDto(SupportedLanguages.Code(language), name, description) }
			.Concat(translations.Where(t => t.Language != language).OrderBy(t => t.Language)
				.Select(t => new PanelTranslationDto(SupportedLanguages.Code(t.Language), t.Name, t.Description)))
			.ToList();

	/// <summary>Il nome di un'icona nei pannelli: il suo codice, o il suo nome se non ne ha uno.</summary>
	public static string? IconName(int? iconId, IReadOnlyDictionary<int, ServiceIconRef> icons)
		=> iconId is { } id && icons.TryGetValue(id, out var icon) ? icon.Code ?? icon.Name : null;

	/// <summary>
	/// L'icona da salvare: quella che c'è se <paramref name="icon"/> è il suo nome, altrimenti quella con quel codice. Un nome
	/// che non è un codice dà 400 su <c>icon</c>, un codice senza icona nel catalogo 404 <c>service.icon_not_found</c>.
	/// </summary>
	public static async Task<int?> ResolveIconAsync(
		IServiceCatalogRepository repository, ServiceSaleKind? kind, string? icon, int? currentIconId, CancellationToken ct)
	{
		if (icon is null)
			return null;
		if (currentIconId is { } current && IconName(current, await repository.FindIconRefsAsync([current], ct)) == icon)
			return current;
		if (!ServiceIconCodes.IsKnown(kind, icon))
			throw new ValidationFailedException([new FieldError("icon", ValidationErrorCodes.Invalid)]);
		return await repository.FindIconIdByCodeAsync(ServiceIconCodes.TypesFor(kind), icon, ct)
			?? throw DomainException.NotFound(CatalogErrors.ServiceIconNotFound);
	}

	/// <summary>Nomi delle copie, uno per lingua, con il suffisso di quella lingua: il primo libero fra quelli già usati.</summary>
	public sealed class CopyNameSets
	{
		private readonly Dictionary<AppLanguage, HashSet<string>> _taken;
		private readonly int _maxLength;

		public CopyNameSets(IEnumerable<(AppLanguage Language, string Name)> taken, int maxLength)
		{
			_taken = taken.GroupBy(t => t.Language).ToDictionary(g => g.Key, g => CopyNames.Taken(g.Select(t => t.Name)));
			_maxLength = maxLength;
		}

		public string Next(AppLanguage language, string name)
		{
			if (!_taken.TryGetValue(language, out var names))
				_taken[language] = names = CopyNames.Taken([]);
			return CopyNames.Next(name, _maxLength, names, CopyNames.SuffixOf(language));
		}

		public IReadOnlyDictionary<AppLanguage, string> Next(IEnumerable<(AppLanguage Language, string Name)> translations)
			=> translations.ToDictionary(t => t.Language, t => Next(t.Language, t.Name));
	}

	public static ComboboxItem Item(Guid id, string value) => new(id, value);
}
