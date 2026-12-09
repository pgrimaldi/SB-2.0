using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Application.Dtos;

/// <summary>Stagione corrente e successiva; la successiva serve al rinnovo delle prenotazioni.</summary>
/// <param name="Version">Versione delle quattro date, da rimandare in <c>If-Match</c>.</param>
public sealed record SeasonDto(DateOnly StartsOn, DateOnly EndsOn, DateOnly? NextStartsOn, DateOnly? NextEndsOn, string Version);

/// <param name="NextStartsOn">Con <paramref name="NextEndsOn"/>: entrambe o nessuna, dopo la fine della stagione corrente.</param>
public sealed record SaveSeasonRequest(DateOnly StartsOn, DateOnly EndsOn, DateOnly? NextStartsOn, DateOnly? NextEndsOn);

public sealed record DateRangeDto(DateOnly StartsOn, DateOnly EndsOn);

/// <summary>Periodo tariffario (es. «Bassa stagione»), anche su più intervalli non contigui.</summary>
/// <param name="Key">Identificativo del periodo; i prezzi del listino vi fanno riferimento. Mai riusato nelle due stagioni.</param>
/// <param name="Version">Versione di nome e intervalli, da rimandare in <c>If-Match</c>.</param>
/// <param name="ContinuesPeriodKey">Solo stagione successiva: la chiave stessa, se la stagione corrente ha un periodo con quella chiave (il rinnovo li abbina).</param>
public sealed record TariffPeriodDto(short Key, string Name, IReadOnlyList<DateRangeDto> Ranges, string Version, short? ContinuesPeriodKey = null);

/// <param name="Ranges">Intervalli dentro la stagione, senza sovrapposizioni tra loro.</param>
/// <param name="ContinuesPeriodKey">Solo creazione di un periodo della stagione successiva: il periodo corrente di cui è la continuazione.</param>
public sealed record SaveTariffPeriodRequest(string Name, IReadOnlyList<DateRangeDto> Ranges, short? ContinuesPeriodKey = null);

/// <summary>Intervalli da cancellare, anche di periodi diversi: tutti o nessuno.</summary>
public sealed record DeleteTariffPeriodRangesRequest(IReadOnlyList<TariffPeriodRangeRequest?>? Ranges);

public sealed record TariffPeriodRangeRequest(short? Key, DateOnly? StartsOn, DateOnly? EndsOn);

public sealed record SectorDto(Guid Id, string Name, short SortOrder)
{
	public static SectorDto FromEntity(MapSector s) => new(s.PublicId, s.Name, s.SortOrder);
}

public sealed record SaveSectorRequest(string Name);

/// <summary>Riga della tabella di Impostazioni › Settori e file; <c>version</c> va in <c>If-Match</c> della rinomina.</summary>
public sealed record SectorRowDto(Guid IdSector, string SectorName, string Version);

/// <summary>Settori da eliminare o duplicare, tutti o nessuno.</summary>
public sealed record SectorIdsRequest(IReadOnlyList<Guid>? IdSectors);

/// <summary>Campi ordinabili della tabella dei settori.</summary>
public static class SectorSortFields
{
	public const string SectorName = "sectorName";

	public static readonly string[] All = [SectorName];
}
