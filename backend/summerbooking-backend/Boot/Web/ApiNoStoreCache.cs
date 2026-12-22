namespace Boot.Web;

/// <summary>
/// Le risposte delle API non devono finire nella cache del browser o dei proxy: contengono dati personali e di cassa che
/// resterebbero sul disco anche dopo il logout. Ogni risposta sotto <c>/api</c>, errori compresi, esce con
/// <c>Cache-Control: no-store</c>. Un endpoint che dichiara da sé la sua politica (gli snapshot pubblici, con
/// <c>no-cache</c> ed <c>ETag</c> perché il client li riusi) la tiene. Va registrato prima di <c>UseExceptionHandler</c>:
/// l'header si scrive all'avvio della risposta, quindi vale anche per quelle scritte dal gestore degli errori.
/// </summary>
public sealed class ApiNoStoreCache
{
	private const string NoStore = "no-store";

	private readonly RequestDelegate _next;

	public ApiNoStoreCache(RequestDelegate next) => _next = next;

	public Task InvokeAsync(HttpContext context)
	{
		if (context.Request.Path.StartsWithSegments("/api"))
		{
			context.Response.OnStarting(static state =>
			{
				var response = (HttpResponse)state;
				if (string.IsNullOrEmpty(response.Headers.CacheControl))
					response.Headers.CacheControl = NoStore;
				return Task.CompletedTask;
			}, context.Response);
		}
		return _next(context);
	}
}
