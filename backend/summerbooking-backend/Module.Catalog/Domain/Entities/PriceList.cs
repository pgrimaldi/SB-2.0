using Module.Catalog.Domain.Enums;
using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Voce di listino di uno stabilimento: un pacchetto (Kind = Package) o un articolo aggiuntivo (Kind =
/// Additional). Radice di consistenza della gerarchia pricing (items, prezzi per settore/periodo/giorno/
/// data, finestre ridotte, prezzi suggeriti).
/// </summary>
public sealed class PriceList : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long PropertyId { get; private set; }
	public Property? Property { get; private set; }
	public PriceListKind Kind { get; private set; }
	/// <summary>Lingua del nome (<see cref="Name"/>); le altre lingue stanno nelle traduzioni.</summary>
	public Shared.Localization.AppLanguage DefaultLanguage { get; private set; }
	public string Name { get; private set; } = null!;

	public short? MaxPeople { get; private set; }
	/// <summary>Pacchetti: numero massimo di articoli aggiuntivi.</summary>
	public short? MaxAdditionalItems { get; private set; }
	public decimal? VatRate { get; private set; }
	public VatNature? VatNature { get; private set; }
	/// <summary>Valido solo nelle file/settori di <see cref="EnabledSectors"/>; senza righe non si vende in nessuna fila.</summary>
	public bool IsSectorRestricted { get; private set; }
	/// <summary>Scelta «Prenotazioni online» del pannello; con <see cref="SalesChannel"/> online_only non conta per la vendita.</summary>
	public bool IsOnlineEnabled { get; private set; }
	/// <summary>Pacchetti: testo libero «Servizi inclusi».</summary>
	public string? IncludedServices { get; private set; }
	/// <summary>«Modifica prezzi intermedi» attiva: senza, il listino non ha prezzi intermedi.</summary>
	public bool IsIntermediatePricesIncluded { get; private set; }
	/// <summary>Articoli aggiuntivi: «assegnabile su mappa».</summary>
	public bool IsMapAssignable { get; private set; }
	public short? CalculationMethodId { get; private set; }
	public CalculationMethod? CalculationMethod { get; private set; }
	public MonthlySetting? MonthlySetting { get; private set; }
	public WeekendSetting? WeekendSetting { get; private set; }
	public SalesChannel SalesChannel { get; private set; }
	public bool IsDefault { get; private set; }
	public bool IsDefaultOnline { get; private set; }
	public bool IsAreaPackage { get; private set; }
	public bool IsCumulative { get; private set; }
	public bool AllowsPublicHolidays { get; private set; }
	public Guid? CreatedByUserId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<PriceListItem> Items { get; private set; } = new List<PriceListItem>();
	public ICollection<PriceListSectorPrice> SectorPrices { get; private set; } = new List<PriceListSectorPrice>();
	public ICollection<PriceListPeriodPrice> PeriodPrices { get; private set; } = new List<PriceListPeriodPrice>();
	public ICollection<PriceListDatePrice> DatePrices { get; private set; } = new List<PriceListDatePrice>();
	public ICollection<PriceListReducedPrice> ReducedPrices { get; private set; } = new List<PriceListReducedPrice>();
	public ICollection<PriceListTranslation> Translations { get; private set; } = new List<PriceListTranslation>();
	public ICollection<PriceListSector> EnabledSectors { get; private set; } = new List<PriceListSector>();
	public ICollection<PriceListArea> Areas { get; private set; } = new List<PriceListArea>();
	public ICollection<PriceListReducedSeason> ReducedSeasonLinks { get; private set; } = new List<PriceListReducedSeason>();

	public const int NameMaxLength = 255;
	public const int IncludedServicesMaxLength = 1000;

	private PriceList() { }

	public static PriceList Create(long propertyId, PriceListKind kind, Guid? createdBy) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = propertyId,
		Kind = kind,
		CreatedByUserId = createdBy,
	};

	public void Update(PriceListData d)
	{
		if (d.VatRate is null == d.VatNature is null)
			throw new ArgumentException("Un'aliquota oppure la natura dell'esenzione.", nameof(d));
		Name = d.Name.Trim();
		MaxPeople = d.MaxPeople;
		MaxAdditionalItems = Kind == PriceListKind.Package ? d.MaxAdditionalItems : null;
		CalculationMethodId = d.CalculationMethodId;
		MonthlySetting = d.MonthlySetting;
		WeekendSetting = d.WeekendSetting;
		SalesChannel = d.SalesChannel;
		IsAreaPackage = Kind == PriceListKind.Package && d.IsAreaPackage;
		IsCumulative = d.IsCumulative;
		AllowsPublicHolidays = d.AllowsPublicHolidays;
		VatRate = d.VatRate;
		VatNature = d.VatNature;
		IsSectorRestricted = d.IsSectorRestricted;
		IsMapAssignable = Kind == PriceListKind.Additional && d.IsMapAssignable;
	}

	/// <summary>Pacchetto predefinito (gestionale e online): uno per tipo di listino, gli altri si spengono altrove.</summary>
	public void SetDefaults(bool isDefault, bool isDefaultOnline)
	{
		IsDefault = isDefault;
		IsDefaultOnline = isDefaultOnline;
	}

	public void SetTranslations(IReadOnlyDictionary<Shared.Localization.AppLanguage, string> translations)
	{
		foreach (var removed in Translations.Where(t => !translations.ContainsKey(t.Language)).ToList())
			Translations.Remove(removed);
		foreach (var (language, name) in translations)
		{
			var current = Translations.FirstOrDefault(t => t.Language == language);
			if (current is null)
				Translations.Add(PriceListTranslation.Create(language, name));
			else
				current.Rename(name);
		}
	}

	/// <summary>Composizione: articoli di magazzino, servizi inclusi, pacchetti a cui l'aggiuntivo è legato.</summary>
	public void ReplaceItems(IEnumerable<PriceListItemData> items)
	{
		Items.Clear();
		foreach (var item in items)
			Items.Add(PriceListItem.Create(item));
	}

	/// <summary>Prezzo stagionale e stagionale mezza giornata per fila; le file senza riga non sono abilitate.</summary>
	public void SetSectorPrices(IReadOnlyDictionary<long, (decimal? Seasonal, decimal? SeasonalHalfDay)> prices)
	{
		foreach (var removed in SectorPrices.Where(p => !prices.ContainsKey(p.SectorId)).ToList())
			SectorPrices.Remove(removed);
		foreach (var (sectorId, (seasonal, halfDay)) in prices)
		{
			var current = SectorPrices.FirstOrDefault(p => p.SectorId == sectorId);
			if (current is null)
				SectorPrices.Add(PriceListSectorPrice.Create(sectorId, seasonal, halfDay));
			else
				current.SetPrices(seasonal, halfDay);
		}
	}

	/// <summary>Tariffe per fila e periodo, aggiornate sul posto: la coppia (fila, periodo) è unica.</summary>
	public void SetPeriodPrices(IReadOnlyList<PeriodPriceData> prices)
	{
		var keys = prices.Select(p => (p.SectorId, p.PeriodGroup)).ToHashSet();
		foreach (var removed in PeriodPrices.Where(p => !keys.Contains((p.SectorId, p.TariffPeriodGroup))).ToList())
			PeriodPrices.Remove(removed);
		foreach (var data in prices)
		{
			var current = PeriodPrices.FirstOrDefault(p => p.SectorId == data.SectorId && p.TariffPeriodGroup == data.PeriodGroup);
			if (current is null)
			{
				current = PriceListPeriodPrice.Create(data.SectorId, data.PeriodGroup);
				PeriodPrices.Add(current);
			}
			current.SetPrices(data);
		}
	}

	/// <summary>Prezzi stagionali ridotti per voce e fila, intero e mezza giornata; una riga senza prezzi non si tiene.</summary>
	public void SetReducedPrices(IReadOnlyDictionary<(long ReducedSeasonId, long SectorId), (decimal? Full, decimal? HalfDay)> prices)
	{
		var kept = prices.Where(p => p.Value.Full is not null || p.Value.HalfDay is not null).ToDictionary(p => p.Key, p => p.Value);
		foreach (var removed in ReducedPrices.Where(p => !kept.ContainsKey((p.ReducedSeasonId, p.SectorId))).ToList())
			ReducedPrices.Remove(removed);
		foreach (var ((seasonId, sectorId), (full, half)) in kept)
		{
			var current = ReducedPrices.FirstOrDefault(p => p.ReducedSeasonId == seasonId && p.SectorId == sectorId);
			if (current is null)
				ReducedPrices.Add(PriceListReducedPrice.Create(seasonId, sectorId, full, half));
			else
				current.SetPrices(full, half);
		}
	}

	/// <summary>Voci di prezzo stagionale ridotto legate al listino; i prezzi delle voci tolte si tolgono.</summary>
	public void SetReducedSeasons(IReadOnlyCollection<long> seasonIds)
	{
		foreach (var removed in ReducedSeasonLinks.Where(l => !seasonIds.Contains(l.ReducedSeasonId)).ToList())
			ReducedSeasonLinks.Remove(removed);
		foreach (var added in seasonIds.Distinct().Where(id => ReducedSeasonLinks.All(l => l.ReducedSeasonId != id)).ToList())
			ReducedSeasonLinks.Add(PriceListReducedSeason.Create(added));
		foreach (var removed in ReducedPrices.Where(p => !seasonIds.Contains(p.ReducedSeasonId)).ToList())
			ReducedPrices.Remove(removed);
	}

	/// <summary>Lega le voci senza togliere le altre (API che non conoscono i legami).</summary>
	public void AddReducedSeasons(IEnumerable<long> seasonIds)
	{
		foreach (var added in seasonIds.Distinct().Where(id => ReducedSeasonLinks.All(l => l.ReducedSeasonId != id)).ToList())
			ReducedSeasonLinks.Add(PriceListReducedSeason.Create(added));
	}

	public void SetEnabledSectors(IReadOnlyCollection<long> sectorIds)
	{
		foreach (var removed in EnabledSectors.Where(s => !sectorIds.Contains(s.SectorId)).ToList())
			EnabledSectors.Remove(removed);
		foreach (var added in sectorIds.Distinct().Where(id => EnabledSectors.All(s => s.SectorId != id)).ToList())
			EnabledSectors.Add(PriceListSector.Create(added));
	}

	public void SetAreas(IReadOnlyCollection<long> spotIds)
	{
		foreach (var removed in Areas.Where(a => !spotIds.Contains(a.SpotId)).ToList())
			Areas.Remove(removed);
		foreach (var added in spotIds.Distinct().Where(id => Areas.All(a => a.SpotId != id)).ToList())
			Areas.Add(PriceListArea.Create(added));
	}

	/// <summary>Dati del pannello che le API di prima non hanno.</summary>
	public void SetPanelData(Shared.Localization.AppLanguage defaultLanguage, bool isOnlineEnabled, string? includedServices, bool isIntermediatePricesIncluded)
	{
		DefaultLanguage = defaultLanguage;
		IsOnlineEnabled = isOnlineEnabled;
		IncludedServices = Kind == PriceListKind.Package && !string.IsNullOrWhiteSpace(includedServices) ? includedServices.Trim() : null;
		IsIntermediatePricesIncluded = isIntermediatePricesIncluded;
	}

	public void SetOnlineEnabled(bool enabled) => IsOnlineEnabled = enabled;

	public void IncludeIntermediatePrices() => IsIntermediatePricesIncluded = true;

	/// <summary>
	/// Prezzi per fila e periodo senza toccare i prezzi intermedi. Le righe che non arrivano perdono i prezzi e si tolgono,
	/// tranne quelle con prezzi intermedi.
	/// </summary>
	public void SetPeriodRates(IReadOnlyList<PeriodPriceData> prices)
	{
		var keys = prices.Select(p => (p.SectorId, p.PeriodGroup)).ToHashSet();
		foreach (var row in PeriodPrices.Where(p => !keys.Contains((p.SectorId, p.TariffPeriodGroup))).ToList())
			row.ClearRates();
		foreach (var data in prices)
		{
			var current = PeriodPrices.FirstOrDefault(p => p.SectorId == data.SectorId && p.TariffPeriodGroup == data.PeriodGroup);
			if (current is null)
			{
				current = PriceListPeriodPrice.Create(data.SectorId, data.PeriodGroup);
				PeriodPrices.Add(current);
			}
			current.SetRates(data);
		}
	}

	/// <summary>Riga della fila e del periodo, creata se manca partendo dai prezzi della riga «tutte le file».</summary>
	public PriceListPeriodPrice PeriodRow(long sectorId, short periodGroup)
	{
		var row = PeriodPrices.FirstOrDefault(p => p.SectorId == sectorId && p.TariffPeriodGroup == periodGroup);
		if (row is not null)
			return row;
		row = PriceListPeriodPrice.Create(sectorId, periodGroup);
		if (PeriodPrices.FirstOrDefault(p => p.SectorId == null && p.TariffPeriodGroup == periodGroup) is { } all)
			row.SetRates(all.Rates());
		PeriodPrices.Add(row);
		return row;
	}

	/// <summary>Toglie tutti i prezzi intermedi.</summary>
	public void ClearIntermediatePrices()
	{
		foreach (var row in PeriodPrices)
			row.ClearStays();
	}

	/// <summary>
	/// Toglie, prezzi intermedi compresi, le righe per periodo di file o periodi eliminati: il pannello non le mostra, quindi
	/// nessuno potrebbe toglierle, e bloccherebbero la duplicazione del listino.
	/// </summary>
	public void DropDeletedPeriodRows(Func<long, bool> isLiveSector, IReadOnlySet<short> deletedPeriods)
	{
		foreach (var removed in PeriodPrices.Where(p => p.SectorId is { } s && !isLiveSector(s)
				|| p.TariffPeriodGroup is { } k && deletedPeriods.Contains(k)).ToList())
			PeriodPrices.Remove(removed);
	}

	/// <summary>Toglie le righe per periodo senza prezzi e senza prezzi intermedi.</summary>
	public void DropEmptyPeriodRows()
	{
		foreach (var removed in PeriodPrices.Where(p => !p.HasRates && p.StayPriceOverrides.Count == 0).ToList())
			PeriodPrices.Remove(removed);
	}

	/// <summary>
	/// Copia con altri nomi: tutti i dati, mai predefinita. Dei servizi inclusi si copiano solo quelli in
	/// <paramref name="liveIncludedServices"/>.
	/// </summary>
	public PriceList CopyAs(string name, IReadOnlyDictionary<Shared.Localization.AppLanguage, string> translations, Guid? createdBy,
		IReadOnlySet<long> liveIncludedServices)
	{
		var copy = Create(PropertyId, Kind, createdBy);
		copy.DefaultLanguage = DefaultLanguage;
		copy.Name = name;
		copy.MaxPeople = MaxPeople;
		copy.MaxAdditionalItems = MaxAdditionalItems;
		copy.VatRate = VatRate;
		copy.VatNature = VatNature;
		copy.IsSectorRestricted = IsSectorRestricted;
		copy.IsMapAssignable = IsMapAssignable;
		copy.CalculationMethodId = CalculationMethodId;
		copy.MonthlySetting = MonthlySetting;
		copy.WeekendSetting = WeekendSetting;
		copy.SalesChannel = SalesChannel;
		copy.IsAreaPackage = IsAreaPackage;
		copy.IsCumulative = IsCumulative;
		copy.AllowsPublicHolidays = AllowsPublicHolidays;
		copy.IsOnlineEnabled = IsOnlineEnabled;
		copy.IncludedServices = IncludedServices;
		copy.IsIntermediatePricesIncluded = IsIntermediatePricesIncluded;
		foreach (var (language, translated) in translations)
			copy.Translations.Add(PriceListTranslation.Create(language, translated));
		foreach (var item in Items.Where(i => i.ItemKind != PackageItemKind.IncludedService || i.IncludedSaleItemId is { } s && liveIncludedServices.Contains(s)))
			copy.Items.Add(PriceListItem.Create(new PriceListItemData(item.ItemKind, item.InventoryItemId, item.IncludedSaleItemId, item.LinkedPriceListId, item.Quantity)));
		foreach (var s in SectorPrices)
			copy.SectorPrices.Add(PriceListSectorPrice.Copy(s));
		foreach (var p in PeriodPrices)
		{
			var row = PriceListPeriodPrice.Create(p.SectorId, p.TariffPeriodGroup);
			row.SetRates(p.Rates());
			foreach (var stay in p.StayPriceOverrides)
				row.SetStay(stay.StayDays, stay.Price);
			copy.PeriodPrices.Add(row);
		}
		foreach (var d in DatePrices)
			copy.DatePrices.Add(PriceListDatePrice.Copy(d));
		foreach (var r in ReducedPrices)
			copy.ReducedPrices.Add(PriceListReducedPrice.Create(r.ReducedSeasonId, r.SectorId, r.Price, r.HalfDayPrice));
		foreach (var l in ReducedSeasonLinks)
			copy.ReducedSeasonLinks.Add(PriceListReducedSeason.Create(l.ReducedSeasonId));
		foreach (var s in EnabledSectors)
			copy.EnabledSectors.Add(PriceListSector.Create(s.SectorId));
		foreach (var a in Areas)
			copy.Areas.Add(PriceListArea.Create(a.SpotId));
		return copy;
	}

	/// <summary>Festivi del pacchetto («Anche festivi»): prezzo come nel weekend.</summary>
	public void SetHolidays(IReadOnlyCollection<DateOnly> dates)
	{
		foreach (var removed in DatePrices.Where(d => d.Kind == DatePriceKind.Holiday && !dates.Contains(d.PriceDate)).ToList())
			DatePrices.Remove(removed);
		foreach (var date in dates.Where(d => DatePrices.All(x => x.Kind != DatePriceKind.Holiday || x.PriceDate != d)))
			DatePrices.Add(PriceListDatePrice.Holiday(date));
	}
}
