using System.Net;
using System.Text.Json;
using Boot.IntegrationTests.Database;
using Module.Booking.Application.Dtos;
using Module.Booking.Domain;
using Module.Catalog.Application.Dtos;
using Npgsql;

namespace Boot.IntegrationTests;

/// <summary>
/// Due prenotazioni create nello stesso istante sulla stessa postazione e lo stesso giorno. Entrambe le richieste
/// arrivano al salvataggio dei consumi solo dopo aver superato il controllo di disponibilità dell'applicazione (le
/// trattiene il cancello della factory finché non ci sono tutte e due): chi decide è il vincolo di esclusione del
/// database, e chi perde riceve 409 <c>booking.spot_unavailable</c>, non un 500.
/// </summary>
[Collection(DatabaseCollection.Name)]
public sealed class ReservationConcurrencyTests
{
	private static readonly DateOnly Day = new(2031, 7, 15);

	private readonly DatabaseFixture _fixture;

	public ReservationConcurrencyTests(DatabaseFixture fixture) => _fixture = fixture;

	private sealed record Scenario(TestProperty Property, Guid PriceListId, IReadOnlyList<Guid> Spots);

	/// <summary>Uno stabilimento con una stagione a periodo unico, una fila di tre ombrelloni e un pacchetto giornaliero.</summary>
	private Task<Scenario> ScenarioAsync() => _fixture.SharedAsync("concorrenza", async () =>
	{
		var property = await _fixture.NewPropertyAsync("Prova concorrenza");
		await property.SeasonAsync(new DateOnly(2031, 6, 1), new DateOnly(2031, 8, 31));
		var period = await property.PeriodAsync("Stagione", new DateOnly(2031, 6, 1), new DateOnly(2031, 8, 31));
		var sector = await property.SectorAsync("Fila A");
		var spots = await property.UmbrellasAsync(sector, 3);
		var priceList = await property.PriceListAsync(new SavePriceListRequest(
			"package", "Giornaliero", null, null, null, null, false, null, null, false, null, "manager_only", false, false, false,
			"daily", null, null, false, null, false, 22m, null, null,
			[new PeriodPricesDto(sector, period, 12m, null, 20m, null, null, null, null, null, null, null, [])], null));
		return new Scenario(property, priceList, spots);
	});

	[Theory]
	[InlineData(0, "full_day", "full_day", 1)]
	[InlineData(1, "morning", "full_day", 1)]
	[InlineData(2, "morning", "afternoon", 2)]
	public async Task Due_prenotazioni_simultanee_sulla_stessa_postazione_si_escludono_se_le_fasce_si_sovrappongono(
		int spot, string first, string second, int expectedCreated)
	{
		if (!_fixture.Available)
			return;
		var scenario = await ScenarioAsync();
		var spotId = scenario.Spots[spot];

		var gate = _fixture.Factory.Gate;
		gate.Expect(2);
		HttpResponseMessage[] responses;
		try
		{
			responses = await Task.WhenAll(
				Task.Run(() => scenario.Property.CreateReservationAsync(Request(scenario, spotId, first))),
				Task.Run(() => scenario.Property.CreateReservationAsync(Request(scenario, spotId, second))));
		}
		finally
		{
			gate.Release();
		}

		var bodies = await Task.WhenAll(responses.Select(r => r.Content.ReadAsStringAsync()));
		var outcome = string.Join("\n", responses.Select((r, i) => $"{(int)r.StatusCode}: {bodies[i]}"));
		Assert.True(gate.Arrived == 2,
			$"Le due richieste dovevano arrivare entrambe al salvataggio dei consumi, ne sono arrivate {gate.Arrived}:\n{outcome}");
		Assert.True(responses.Count(r => r.StatusCode == HttpStatusCode.Created) == expectedCreated, outcome);
		for (var i = 0; i < responses.Length; i++)
		{
			if (responses[i].StatusCode == HttpStatusCode.Created)
				continue;
			Assert.True(responses[i].StatusCode == HttpStatusCode.Conflict, outcome);
			Assert.Equal(BookingErrors.SpotUnavailable, JsonDocument.Parse(bodies[i]).RootElement.GetProperty("code").GetString());
		}

		Assert.Equal(expectedCreated, await ActiveConsumptionsAsync(scenario.Property.Id, spotId));
	}

	private static CreateReservationRequest Request(Scenario scenario, Guid spotId, string dayPart)
		=> new(new SaveReservationRequest(
			new CustomerInput(null, null, null, null, null, IsGeneric: true), Day, Day, dayPart, false,
			[new ReservationSpotInput(spotId, null, null, scenario.PriceListId, null, null, null, null, null, null)],
			null, null, null, null, null, null, null, false), null);

	/// <summary>Consumi vivi della postazione nel giorno: quelli che il vincolo di esclusione mette a confronto.</summary>
	private static async Task<long> ActiveConsumptionsAsync(Guid propertyId, Guid spotId)
	{
		await using var db = new NpgsqlConnection(DatabaseBootFactory.ConnectionString);
		await db.OpenAsync();
		await using var cmd = new NpgsqlCommand("""
			SELECT count(*) FROM booking.resource_consumptions
			WHERE property_id = @p AND resource_id = @s AND consumption_date = @d AND state <> 'released' AND deleted_at IS NULL
			""", db);
		cmd.Parameters.AddWithValue("p", propertyId);
		cmd.Parameters.AddWithValue("s", spotId);
		cmd.Parameters.AddWithValue("d", Day);
		return (long)(await cmd.ExecuteScalarAsync())!;
	}
}
