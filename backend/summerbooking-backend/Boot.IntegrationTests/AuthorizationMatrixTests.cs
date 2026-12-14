using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Boot.IntegrationTests;

/// <summary>
/// La matrice di autorizzazione dell'API: per ogni endpoint, se e' anonimo e quali policy richiede. Un endpoint anonimo
/// nuovo o un permesso cambiato fanno fallire il test finche' lo snapshot non viene aggiornato, cosi' la modifica si
/// vede nel diff e qualcuno la approva.
/// </summary>
public sealed class AuthorizationMatrixTests : IClassFixture<BootFactory>
{
	private readonly BootFactory _factory;

	public AuthorizationMatrixTests(BootFactory factory) => _factory = factory;

	[Fact]
	public void Ogni_endpoint_dichiara_chi_puo_chiamarlo()
	{
		// Senza dichiarazione vale la policy di fallback (utente autenticato): protetto, ma non e' una scelta esplicita.
		var undeclared = Endpoints()
			.Where(e => !e.Anonymous && !e.RequiresAuthorization)
			.Select(e => e.Route)
			.ToList();

		Assert.True(undeclared.Count == 0,
			"Endpoint senza RequireAuthorization/AllowAnonymous esplicito:\n" + string.Join("\n", undeclared));
	}

	[Fact]
	public void La_matrice_di_autorizzazione_e_quella_approvata()
	{
		var text = new StringBuilder();
		text.Append("# Endpoint -> chi puo' chiamarlo. Generato da AuthorizationMatrixTests: non modificare a mano.\n");
		foreach (var e in Endpoints().OrderBy(e => e.Route, StringComparer.Ordinal))
		{
			var who = e.Anonymous ? "ANONIMO" : e.Policies.Count > 0 ? string.Join(", ", e.Policies) : "autenticato";
			text.Append(e.Route).Append(" -> ").Append(who).Append('\n');
		}
		Snapshot.Match("authorization.txt", text.ToString());
	}

	private sealed record EndpointAuth(string Route, bool Anonymous, bool RequiresAuthorization, IReadOnlyList<string> Policies);

	private List<EndpointAuth> Endpoints()
	{
		var sources = _factory.Services.GetServices<EndpointDataSource>();
		return sources.SelectMany(s => s.Endpoints).OfType<RouteEndpoint>()
			.Select(e =>
			{
				var methods = e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? ["*"];
				var route = $"{string.Join("|", methods)} /{e.RoutePattern.RawText?.TrimStart('/')}";
				var anonymous = e.Metadata.GetOrderedMetadata<IAllowAnonymous>().Any();
				var authorize = e.Metadata.GetOrderedMetadata<IAuthorizeData>();
				var policies = authorize.Select(a => a.Policy).Where(p => !string.IsNullOrEmpty(p)).Select(p => p!)
					.Concat(e.Metadata.GetOrderedMetadata<AuthorizationPolicy>().Select(_ => "(policy inline)"))
					.Distinct().OrderBy(p => p, StringComparer.Ordinal).ToList();
				return new EndpointAuth(route, anonymous, authorize.Count > 0 || policies.Count > 0, policies);
			})
			.GroupBy(e => e.Route).Select(g => g.First())
			.ToList();
	}
}
