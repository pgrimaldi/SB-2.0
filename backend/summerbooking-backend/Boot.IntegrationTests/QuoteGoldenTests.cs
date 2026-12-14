using System.Globalization;
using Boot.IntegrationTests.Database;
using Module.Catalog.Application.Dtos;

namespace Boot.IntegrationTests;

/// <summary>
/// Preventivi del gestionale (<c>POST /api/catalog/quotes</c>) su uno stabilimento di prova con listini dai valori noti.
/// Ogni totale atteso è calcolato a mano dalle tariffe qui sotto e dalle regole del motore di prezzo; il conto è nel
/// commento del caso. Un caso marcato «comportamento attuale, da confermare» fissa quello che il motore fa oggi su una
/// regola che nessuno ha ancora confermato: se cambia, il test lo segnala e la scelta va fatta apposta.
/// </summary>
/// <remarks>
/// <para>Stagione 2031: giugno è «Bassa», luglio e agosto «Alta». Le date cadono così: 1 giugno domenica, 7 sabato;
/// 1 luglio martedì, 5 sabato.</para>
/// <para>Tariffe della fila (uguali per i due pacchetti):</para>
/// <list type="table">
///   <item><term>Bassa</term><description>giorno 20, weekend 25, 7 giorni 120, 14 giorni 220, mese 400, mezza giornata 12, mezza giornata nel weekend 15</description></item>
///   <item><term>Alta</term><description>giorno 30, weekend 40, 7 giorni 180, 14 giorni 330, mese 700, mezza giornata 18, mezza giornata nel weekend 22</description></item>
///   <item><term>Stagionale</term><description>1500 a giornata intera, 900 a mezza giornata</description></item>
/// </list>
/// <para>Pacchetto «A»: giornaliero con weekend (sabato e domenica). Pacchetto «P»: proporzionale. Codice sconto
/// PROVA10: 10% su tutto, solo con il codice.</para>
/// </remarks>
[Collection(DatabaseCollection.Name)]
public sealed class QuoteGoldenTests
{
	private readonly DatabaseFixture _fixture;

	public QuoteGoldenTests(DatabaseFixture fixture) => _fixture = fixture;

	private sealed record Scenario(TestProperty Property, Guid Spot, IReadOnlyDictionary<string, Guid> Packages);

	private Task<Scenario> ScenarioAsync() => _fixture.SharedAsync("prezzi", async () =>
	{
		var property = await _fixture.NewPropertyAsync("Prova prezzi");
		await property.SeasonAsync(new DateOnly(2031, 6, 1), new DateOnly(2031, 8, 31));
		var low = await property.PeriodAsync("Bassa", new DateOnly(2031, 6, 1), new DateOnly(2031, 6, 30));
		var high = await property.PeriodAsync("Alta", new DateOnly(2031, 7, 1), new DateOnly(2031, 8, 31));
		var sector = await property.SectorAsync("Fila A");
		var spot = (await property.UmbrellasAsync(sector, 1))[0];

		IReadOnlyList<PeriodPricesDto> rates =
		[
			new(sector, low, HalfDay: 12m, HalfDayWeekend: 15m, Daily: 20m, Weekend: 25m, HalfDay7: null, Days7: 120m, HalfDay14: null, Days14: 220m,
				HalfDayMonthly: null, Monthly: 400m, StayOverrides: []),
			new(sector, high, HalfDay: 18m, HalfDayWeekend: 22m, Daily: 30m, Weekend: 40m, HalfDay7: null, Days7: 180m, HalfDay14: null, Days14: 330m,
				HalfDayMonthly: null, Monthly: 700m, StayOverrides: []),
		];
		SavePriceListRequest Package(string name, string method) => new(
			"package", name, null, null, null, null, false, null, null, false, null, "manager_only", false, false, false,
			method, null, "saturday_sunday", false, null, false, 22m, null, [new SectorPriceDto(sector, 1500m, 900m)], rates, null);

		var packages = new Dictionary<string, Guid>
		{
			["A"] = await property.PriceListAsync(Package("Giornaliero con weekend", "daily_with_weekend")),
			["P"] = await property.PriceListAsync(Package("Proporzionale", "proportional")),
		};
		await property.DiscountAsync(new SaveDiscountRequest(
			"PROVA10", "Prova 10%", true, "percentage", 10m, "all", null, null, "manager_and_online", null, true, null, null, null));
		return new Scenario(property, spot, packages);
	});

	[Theory]
	// --- pacchetto A, giornaliero con weekend ---
	// un giorno feriale: prezzo giornaliero
	[InlineData("A 1 giorno feriale bassa", "A", "2031-06-03", "2031-06-03", "full_day", false, null, 20)]
	[InlineData("A 1 giorno feriale alta", "A", "2031-07-08", "2031-07-08", "full_day", false, null, 30)]
	// un sabato: prezzo weekend
	[InlineData("A 1 giorno sabato", "A", "2031-06-07", "2031-06-07", "full_day", false, null, 25)]
	// venerdì-domenica: 20 + 2 x 25
	[InlineData("A fine settimana venerdi-domenica", "A", "2031-06-06", "2031-06-08", "full_day", false, null, 70)]
	// 7 giorni da lunedì: scaglione di 7 giorni, il weekend dentro lo scaglione non si paga a parte
	[InlineData("A 7 giorni", "A", "2031-06-02", "2031-06-08", "full_day", false, null, 120)]
	// 10 giorni da sabato: scaglione di 7 (120), poi sabato e domenica a prezzo weekend (2 x 25) e il lunedì dalla griglia (20)
	[InlineData("A 10 giorni da sabato", "A", "2031-06-07", "2031-06-16", "full_day", false, null, 190)]
	// 14 giorni: scaglione di 14 giorni
	[InlineData("A 14 giorni", "A", "2031-06-02", "2031-06-15", "full_day", false, null, 220)]
	// giugno intero (30 giorni = giorni del mese di inizio): prezzo mensile
	[InlineData("A mese di giugno", "A", "2031-06-01", "2031-06-30", "full_day", false, null, 400)]
	[InlineData("A mese di luglio", "A", "2031-07-01", "2031-07-31", "full_day", false, null, 700)]
	// 1-30 luglio (un giorno meno del mese): niente mensile; scaglione di 14 (330), poi 16 giorni con 4 di weekend
	// (4 x 40) e 12 feriali dalla griglia (7 giorni 180 + 5 x 30 = 330): 820, più del mese intero (700)
	[InlineData("A 30 giorni di luglio costano piu del mese intero (comportamento attuale, da confermare)", "A", "2031-07-01", "2031-07-30", "full_day", false, null, 820)]
	// a cavallo dei periodi ogni tratto si calcola da sé: domenica e lunedì in bassa (25 + 20), martedì e mercoledì in alta (2 x 30)
	[InlineData("A 4 giorni a cavallo di bassa e alta", "A", "2031-06-29", "2031-07-02", "full_day", false, null, 105)]
	// 7 giorni a cavallo: nessuno scaglione di 7 giorni; bassa sab-dom-lun (25 + 25 + 20), alta mar-ven (4 x 30)
	[InlineData("A 7 giorni a cavallo dei periodi senza prezzo settimanale (comportamento attuale, da confermare)", "A", "2031-06-28", "2031-07-04", "full_day", false, null, 190)]
	// mezza giornata: feriale al prezzo di mezza giornata, weekend al prezzo di mezza giornata nel weekend
	[InlineData("A mattina feriale", "A", "2031-06-03", "2031-06-03", "morning", false, null, 12)]
	[InlineData("A pomeriggio sabato", "A", "2031-06-07", "2031-06-07", "afternoon", false, null, 15)]
	// venerdì-domenica di mattina: 12 + 2 x 15
	[InlineData("A mattina venerdi-domenica", "A", "2031-06-06", "2031-06-08", "morning", false, null, 42)]
	[InlineData("A pomeriggio 3 giorni feriali alta", "A", "2031-07-08", "2031-07-10", "afternoon", false, null, 54)]
	// stagionale: il prezzo stagionale della fila, qualunque siano le date
	[InlineData("A stagionale", "A", "2031-06-01", "2031-08-31", "full_day", true, null, 1500)]
	[InlineData("A stagionale mattina", "A", "2031-06-01", "2031-08-31", "morning", true, null, 900)]
	// sconto: 120 meno il 10%
	[InlineData("A 7 giorni con codice sconto del 10 per cento", "A", "2031-06-02", "2031-06-08", "full_day", false, "PROVA10", 108)]
	// --- pacchetto P, proporzionale ---
	// fino a 3 giorni sabato e domenica a prezzo weekend: 20 + 2 x 25
	[InlineData("P fine settimana venerdi-domenica", "P", "2031-06-06", "2031-06-08", "full_day", false, null, 70)]
	// da 4 a 6 giorni il weekend non conta più: 5 x 20
	[InlineData("P 5 giorni mercoledi-domenica senza prezzo weekend", "P", "2031-06-04", "2031-06-08", "full_day", false, null, 100)]
	[InlineData("P 7 giorni", "P", "2031-06-02", "2031-06-08", "full_day", false, null, 120)]
	// 10 giorni: 120 / 7 x 10 = 171,43, arrotondato a un decimale nella griglia
	[InlineData("P 10 giorni", "P", "2031-06-02", "2031-06-11", "full_day", false, null, 171.4)]
	public async Task Il_preventivo_del_gestionale_da_il_totale_calcolato_a_mano(
		string caso, string package, string from, string to, string dayPart, bool seasonal, string? discountCode, double expectedTotal)
	{
		if (!_fixture.Available)
			return;
		var scenario = await ScenarioAsync();

		var quote = await scenario.Property.QuoteAsync(new QuoteRequest(
			DateOnly.Parse(from, CultureInfo.InvariantCulture), DateOnly.Parse(to, CultureInfo.InvariantCulture), dayPart, seasonal,
			[new QuoteSpotRequest(scenario.Spot, null, scenario.Packages[package], null, null, null, null, null)], null, discountCode));

		var detail = $"{caso}: righe " + string.Join("; ", quote.Lines.Select(l =>
			$"{l.Description} {l.Amount} ({l.Rule}) [{string.Join(", ", l.Segments.Select(s => $"{s.From}..{s.To} {s.Amount} {s.Rule}"))}]"));
		Assert.True((decimal)expectedTotal == quote.Total, $"atteso {expectedTotal}, ottenuto {quote.Total}. {detail}");
		Assert.Empty(quote.Warnings);
		if (discountCode is null)
			Assert.Null(quote.Discount);
		else
			Assert.Equal(quote.Subtotal - quote.Total, quote.Discount?.Amount);
	}
}
