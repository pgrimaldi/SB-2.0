namespace BuildingBlocks.Application.Text;

/// <summary>
/// Pulizia dell'HTML scritto con l'editor del gestionale (descrizioni, regolamenti, testi delle pagine pubbliche):
/// resta solo quello che l'editor produce, il resto si toglie. La lunghezza massima si controlla prima, sul testo
/// ricevuto.
/// </summary>
public interface IRichTextSanitizer
{
	/// <summary>L'HTML ripulito; null resta null, e un testo che dopo la pulizia è vuoto diventa null.</summary>
	string? Sanitize(string? html);
}
