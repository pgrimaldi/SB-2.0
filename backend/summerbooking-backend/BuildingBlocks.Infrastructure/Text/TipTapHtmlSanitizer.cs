using AngleSharp.Dom;
using BuildingBlocks.Application.Text;
using Ganss.Xss;

namespace BuildingBlocks.Infrastructure.Text;

/// <summary>
/// Lascia solo i tag e gli attributi dell'editor TipTap del gestionale: paragrafi, a capo, grassetto, corsivo,
/// sottolineato, elenchi e link (http, https, mailto). Un link che apre una nuova scheda ha sempre
/// <c>rel="noopener noreferrer"</c>.
/// </summary>
public sealed class TipTapHtmlSanitizer : IRichTextSanitizer
{
	private static readonly string[] RequiredRel = ["noopener", "noreferrer"];

	private readonly HtmlSanitizer _sanitizer;

	public TipTapHtmlSanitizer()
	{
		_sanitizer = new HtmlSanitizer(new HtmlSanitizerOptions
		{
			AllowedTags = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "p", "br", "strong", "em", "u", "ul", "ol", "li", "a" },
			AllowedAttributes = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "href", "target", "rel", "title", "class", "start", "type" },
			AllowedSchemes = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "http", "https", "mailto" },
			UriAttributes = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "href" },
			AllowedCssProperties = new HashSet<string>(),
			AllowedAtRules = new HashSet<AngleSharp.Css.Dom.CssRuleType>(),
		});
		_sanitizer.PostProcessNode += (_, e) =>
		{
			if (e.Node is not IElement element)
				return;
			// Attributi permessi solo sul loro tag.
			if (element.LocalName != "a")
				foreach (var name in new[] { "href", "target", "rel", "title", "class" })
					element.RemoveAttribute(name);
			if (element.LocalName != "ol")
				foreach (var name in new[] { "start", "type" })
					element.RemoveAttribute(name);
			if (element.LocalName == "a" && element.GetAttribute("target") == "_blank")
			{
				var rel = (element.GetAttribute("rel") ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
				element.SetAttribute("rel", string.Join(' ', rel.Union(RequiredRel, StringComparer.OrdinalIgnoreCase)));
			}
		};
	}

	public string? Sanitize(string? html)
	{
		if (html is null)
			return null;
		var clean = _sanitizer.Sanitize(html).Trim();
		return clean.Length == 0 ? null : clean;
	}
}
