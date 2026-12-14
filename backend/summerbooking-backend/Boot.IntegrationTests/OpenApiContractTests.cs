using System.Text.Json;
using System.Text.Json.Nodes;

namespace Boot.IntegrationTests;

/// <summary>
/// Il contratto delle API verso il front: il documento OpenAPI di ogni modulo confrontato con quello approvato. Un
/// campo tolto, rinominato o reso obbligatorio si vede qui, prima che lo scopra il front a runtime.
/// </summary>
public sealed class OpenApiContractTests : IClassFixture<BootFactory>
{
	private static readonly JsonSerializerOptions Indented = new() { WriteIndented = true };

	private readonly BootFactory _factory;

	public OpenApiContractTests(BootFactory factory) => _factory = factory;

	public static TheoryData<string> Documents() =>
	[
		"identity", "catalog", "booking", "payment", "fiskaly", "fiscalprint", "notification", "switchboard", "chatbot",
		"privacy", "infra", "audit",
	];

	[Theory]
	[MemberData(nameof(Documents))]
	public async Task Il_contratto_del_modulo_e_quello_approvato(string document)
	{
		using var client = _factory.CreateClient();
		var response = await client.GetAsync($"/swagger/{document}/swagger.json");
		response.EnsureSuccessStatusCode();

		var json = JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
		Snapshot.Match($"openapi/{document}.json", Sorted(json)!.ToJsonString(Indented) + "\n");
	}

	/// <summary>Chiavi degli oggetti in ordine alfabetico: il diff mostra i cambiamenti, non gli spostamenti.</summary>
	private static JsonNode? Sorted(JsonNode? node) => node switch
	{
		JsonObject o => new JsonObject(o.OrderBy(p => p.Key, StringComparer.Ordinal)
			.Select(p => KeyValuePair.Create(p.Key, Sorted(p.Value)))),
		JsonArray a => new JsonArray(a.Select(Sorted).ToArray()),
		JsonValue v => JsonNode.Parse(v.ToJsonString()),
		_ => null,
	};
}
