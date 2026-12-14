using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Module.Booking.Application.Dtos;
using Module.Catalog.Application.Dtos;
using Module.Identity.Application.Abstractions;
using Npgsql;
using Shared.Security;

namespace Boot.IntegrationTests.Database;

/// <summary>
/// Uno stabilimento di prova costruito con le API vere (registrazione, stagione, settori, mappa, listini) e un client
/// autenticato come suo amministratore. Non tocca nessun dato esistente: tutto ciò che crea è legato al suo
/// stabilimento, e <see cref="DeleteAsync"/> lo cancella.
/// </summary>
public sealed class TestProperty
{
	private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

	private TestProperty(Guid id, HttpClient client)
	{
		Id = id;
		Client = client;
	}

	public Guid Id { get; }

	public HttpClient Client { get; }

	/// <summary>Registra lo stabilimento dal form pubblico e prepara un client con il token del suo amministratore.</summary>
	public static async Task<TestProperty> RegisterAsync(DatabaseBootFactory factory, string name)
	{
		var anonymous = factory.CreateClient();
		using var form = new MultipartFormDataContent
		{
			{ new StringContent($"{name} {Guid.NewGuid():N}"), "name" },
			{ new StringContent("Prova"), "city" },
			{ new StringContent("Test Integrazione"), "contactFullName" },
			{ new StringContent($"test-{Guid.NewGuid():N}@example.com"), "email" },
			{ new StringContent("+39"), "phoneCountryCode" },
			{ new StringContent("3331234567"), "phone" },
		};
		var response = await anonymous.PostAsync("/api/catalog/property-registrations", form);
		var id = (await ReadAsync<PropertyRegisteredDto>(response)).Id;

		string token;
		using (var scope = factory.Services.CreateScope())
			token = scope.ServiceProvider.GetRequiredService<ITokenIssuer>()
				.IssueAccessToken(new AccessTokenSubject(Guid.NewGuid(), RoleCodes.Admin, id)).Token;
		var client = factory.CreateClient();
		client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
		return new TestProperty(id, client);
	}

	public async Task SeasonAsync(DateOnly startsOn, DateOnly endsOn)
		=> await ReadAsync<SeasonDto>(await Client.PutAsJsonAsync("/api/catalog/season", new SaveSeasonRequest(startsOn, endsOn, null, null), Json));

	public async Task<short> PeriodAsync(string name, DateOnly startsOn, DateOnly endsOn)
		=> (await ReadAsync<TariffPeriodDto>(await Client.PostAsJsonAsync("/api/catalog/tariff-periods",
			new SaveTariffPeriodRequest(name, [new Module.Catalog.Application.Dtos.DateRangeDto(startsOn, endsOn)]), Json))).Key;

	public async Task<Guid> SectorAsync(string name)
		=> (await ReadAsync<SectorDto>(await Client.PostAsJsonAsync("/api/catalog/sectors", new SaveSectorRequest(name), Json))).Id;

	/// <summary>Reticolo della mappa e una fila di ombrelloni numerati da 1, tutti nel settore indicato.</summary>
	public async Task<IReadOnlyList<Guid>> UmbrellasAsync(Guid sectorId, short count)
	{
		var settings = await ReadAsync<MapSettingsDto>(await Client.GetAsync("/api/catalog/map/settings"));
		using (var put = new HttpRequestMessage(HttpMethod.Put, "/api/catalog/map/settings")
		{
			Content = JsonContent.Create(new SaveMapSettingsRequest(1, count, 0, null, null, false), options: Json),
		})
		{
			put.Headers.IfMatch.Add(new EntityTagHeaderValue($"\"{settings.ConfigurationVersion}\""));
			await ReadAsync<MapSettingsDto>(await Client.SendAsync(put));
		}
		var cells = Enumerable.Range(1, count).Select(c => new MapCellDto(1, (short)c)).ToList();
		var spots = await ReadAsync<List<MapSpotDto>>(await Client.PostAsJsonAsync("/api/catalog/map/spots",
			new FillMapCellsRequest(cells, "umbrella", "1", sectorId, null, false, null, null), Json));
		return spots.OrderBy(s => s.Column).Select(s => s.Id).ToList();
	}

	public async Task<Guid> PriceListAsync(SavePriceListRequest request)
		=> (await ReadAsync<PriceListDto>(await Client.PostAsJsonAsync("/api/catalog/price-lists", request, Json))).Id;

	public async Task DiscountAsync(SaveDiscountRequest request)
		=> await ReadAsync<JsonElement>(await Client.PostAsJsonAsync("/api/catalog/discounts", request, Json));

	public async Task<QuoteDto> QuoteAsync(QuoteRequest request)
		=> await ReadAsync<QuoteDto>(await Client.PostAsJsonAsync("/api/catalog/quotes", request, Json));

	public Task<HttpResponseMessage> CreateReservationAsync(CreateReservationRequest request)
		=> Client.PostAsJsonAsync("/api/booking/reservations", request, Json);

	public static async Task<T> ReadAsync<T>(HttpResponseMessage response)
	{
		var body = await response.Content.ReadAsStringAsync();
		Assert.True(response.IsSuccessStatusCode,
			$"{response.RequestMessage?.Method} {response.RequestMessage?.RequestUri} -> {(int)response.StatusCode}: {body}");
		return JsonSerializer.Deserialize<T>(body, Json)!;
	}

	/// <summary>
	/// Cancella tutto ciò che lo stabilimento ha lasciato nei moduli toccati. È SQL a mano perché non esiste un'API che
	/// elimini davvero uno stabilimento con le sue prenotazioni: lo si cerca per colonna <c>property_id</c> in ogni
	/// tabella degli schemi, così una tabella nuova legata allo stabilimento è compresa senza cambiare il test. Gli eventi
	/// rimasti nelle outbox (i test non hanno il dispatcher) si tolgono anche loro: un'API di sviluppo avviata dopo li
	/// consegnerebbe per uno stabilimento che non c'è più.
	/// </summary>
	public static async Task DeleteAsync(string connectionString, Guid propertyId)
	{
		await using var db = new NpgsqlConnection(connectionString);
		await db.OpenAsync();

		long? catalogId;
		await using (var cmd = new NpgsqlCommand("SELECT id FROM catalog.properties WHERE public_id = @p", db))
		{
			cmd.Parameters.AddWithValue("p", propertyId);
			catalogId = await cmd.ExecuteScalarAsync() as long?;
		}

		// tabelle con property_id (le partizioni si cancellano dalla tabella madre); prima i consumi e le prenotazioni,
		// che con le cascate portano via le righe figlie
		var tables = new List<(string Table, string Type)>();
		await using (var cmd = new NpgsqlCommand("""
			SELECT format('%I.%I', c.table_schema, c.table_name), c.data_type
			FROM information_schema.columns c
			JOIN pg_class k ON k.oid = format('%I.%I', c.table_schema, c.table_name)::regclass
			WHERE c.column_name = 'property_id' AND k.relkind IN ('r', 'p') AND NOT k.relispartition
			  AND c.table_schema IN ('booking', 'catalog', 'audit', 'identity', 'payment', 'fiskaly', 'fiscalprint', 'notification', 'switchboard', 'chatbot', 'privacy', 'infra')
			ORDER BY c.table_name = 'resource_consumptions' DESC, c.table_name = 'reservations' DESC, 1
			""", db))
		await using (var reader = await cmd.ExecuteReaderAsync())
			while (await reader.ReadAsync())
				tables.Add((reader.GetString(0), reader.GetString(1)));

		var pending = tables.Where(t => t.Type == "uuid" || catalogId is not null && t.Type == "bigint").ToList();
		// i vincoli fra tabelle sorelle (ad esempio postazioni e settori) decidono l'ordine: si riprova finché si svuota
		for (var round = 0; round < 10 && pending.Count > 0; round++)
		{
			var failed = new List<(string Table, string Type)>();
			foreach (var (table, type) in pending)
			{
				await using var cmd = new NpgsqlCommand($"DELETE FROM {table} WHERE property_id = @p", db);
				cmd.Parameters.AddWithValue("p", type == "uuid" ? propertyId : catalogId!.Value);
				try
				{
					await cmd.ExecuteNonQueryAsync();
				}
				catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.ForeignKeyViolation)
				{
					failed.Add((table, type));
				}
			}
			pending = failed;
		}
		Assert.True(pending.Count == 0, "Pulizia incompleta: " + string.Join(", ", pending.Select(p => p.Table)));

		if (catalogId is not null)
			await using (var cmd = new NpgsqlCommand("DELETE FROM catalog.properties WHERE id = @id", db))
			{
				cmd.Parameters.AddWithValue("id", catalogId.Value);
				await cmd.ExecuteNonQueryAsync();
			}

		var outboxes = new List<string>();
		await using (var cmd = new NpgsqlCommand(
			"SELECT format('%I.%I', table_schema, table_name) FROM information_schema.tables WHERE table_name = 'outbox_messages'", db))
		await using (var reader = await cmd.ExecuteReaderAsync())
			while (await reader.ReadAsync())
				outboxes.Add(reader.GetString(0));
		foreach (var outbox in outboxes)
			await using (var cmd = new NpgsqlCommand($"DELETE FROM {outbox} WHERE payload::text LIKE @p", db))
			{
				cmd.Parameters.AddWithValue("p", $"%{propertyId}%");
				await cmd.ExecuteNonQueryAsync();
			}
	}
}
