using Module.Catalog.Domain.Enums;
using Shared.Contracts;
using Shared.Localization;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Prezzo automatico (es. «Coperto»): si aggiunge da solo agli ordini dei servizi indicati, nei periodi, giorni e fasce
/// orarie di validità; una volta per ordine oppure per ogni servizio.
/// </summary>
public sealed class AutomaticPrice : IAuditable, ISoftDeletable
{
	public const int NameMaxLength = 255;

	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long PropertyId { get; private set; }
	/// <summary>Lingua di <see cref="Name"/> e <see cref="Description"/>; le altre lingue stanno nelle traduzioni.</summary>
	public AppLanguage DefaultLanguage { get; private set; }
	public string Name { get; private set; } = null!;
	public string? Description { get; private set; }
	public decimal Price { get; private set; }
	public decimal? VatRate { get; private set; }
	public VatNature? VatNature { get; private set; }
	public int? IconId { get; private set; }
	public long? IconAssetId { get; private set; }
	public bool IsPurchasable { get; private set; }
	/// <summary>true = si applica a ogni servizio dell'ordine; false = una volta per ordine.</summary>
	public bool AppliesPerService { get; private set; }
	public bool IsSectorRestricted { get; private set; }
	/// <summary>Giorni di validità; vuoto = tutti.</summary>
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<AutomaticPriceTranslation> Translations { get; private set; } = new List<AutomaticPriceTranslation>();
	public ICollection<AutomaticPriceService> Services { get; private set; } = new List<AutomaticPriceService>();
	public ICollection<AutomaticPricePeriod> Periods { get; private set; } = new List<AutomaticPricePeriod>();
	public ICollection<AutomaticPriceSector> Sectors { get; private set; } = new List<AutomaticPriceSector>();

	private AutomaticPrice() { }

	public static AutomaticPrice Create(long propertyId) => new() { PublicId = Guid.CreateVersion7(), PropertyId = propertyId };

	public void Update(AutomaticPriceData d)
	{
		if (d.VatRate is null == d.VatNature is null)
			throw new ArgumentException("Un'aliquota oppure la natura dell'esenzione.", nameof(d));
		Name = d.Name.Trim();
		Description = d.Description;
		Price = d.Price;
		VatRate = d.VatRate;
		VatNature = d.VatNature;
		IconId = d.IconId;
		IconAssetId = d.IconAssetId;
		IsPurchasable = d.IsPurchasable;
		AppliesPerService = d.AppliesPerService;
		IsSectorRestricted = d.IsSectorRestricted;
	}

	public void SetDefaultLanguage(AppLanguage language) => DefaultLanguage = language;

	/// <summary>Dati della tab Info Generali: nome e descrizione nella lingua principale, icona o immagine.</summary>
	public void UpdateGeneral(string name, string? description, int? iconId, long? iconAssetId)
	{
		Name = name.Trim();
		Description = description;
		IconId = iconId;
		IconAssetId = iconAssetId;
	}

	/// <summary>Dati della tab Prezzi e Validità (senza figli).</summary>
	public void UpdatePrices(decimal price, decimal? vatRate, VatNature? vatNature, bool isPurchasable, bool appliesPerService, bool isSectorRestricted)
	{
		if (vatRate is null == vatNature is null)
			throw new ArgumentException("Un'aliquota oppure la natura dell'esenzione.", nameof(vatRate));
		Price = price;
		VatRate = vatRate;
		VatNature = vatNature;
		IsPurchasable = isPurchasable;
		AppliesPerService = appliesPerService;
		IsSectorRestricted = isSectorRestricted;
	}

	public void SetTranslations(IReadOnlyDictionary<AppLanguage, (string Name, string? Description)> translations)
	{
		foreach (var removed in Translations.Where(t => !translations.ContainsKey(t.Language)).ToList())
			Translations.Remove(removed);
		foreach (var (language, (name, description)) in translations)
		{
			var current = Translations.FirstOrDefault(t => t.Language == language);
			if (current is null)
				Translations.Add(AutomaticPriceTranslation.Create(language, name, description));
			else
				current.Update(name, description);
		}
	}

	public void SetServices(IReadOnlyCollection<long> saleItemIds)
	{
		foreach (var removed in Services.Where(s => !saleItemIds.Contains(s.SaleItemId)).ToList())
			Services.Remove(removed);
		foreach (var added in saleItemIds.Where(id => Services.All(s => s.SaleItemId != id)))
			Services.Add(AutomaticPriceService.Create(added));
	}

	public void SetSectors(IReadOnlyCollection<long> sectorIds)
	{
		foreach (var removed in Sectors.Where(s => !sectorIds.Contains(s.SectorId)).ToList())
			Sectors.Remove(removed);
		foreach (var added in sectorIds.Where(id => Sectors.All(s => s.SectorId != id)))
			Sectors.Add(AutomaticPriceSector.Create(added));
	}

	/// <summary>Copia con un altro nome (e altri nomi tradotti): stessi dati, servizi, periodi e settori, stessa icona o immagine.</summary>
	public AutomaticPrice CopyAs(string name, IReadOnlyDictionary<AppLanguage, string> translatedNames)
	{
		var copy = Create(PropertyId);
		copy.DefaultLanguage = DefaultLanguage;
		copy.Update(new AutomaticPriceData(
			name, Description, Price, VatRate, VatNature, IconId, IconAssetId, IsPurchasable, AppliesPerService, IsSectorRestricted));
		copy.SetTranslations(Translations.ToDictionary(t => t.Language, t => (translatedNames.GetValueOrDefault(t.Language, t.Name), t.Description)));
		copy.SetServices(Services.Select(x => x.SaleItemId).ToList());
		copy.SetSectors(Sectors.Select(x => x.SectorId).ToList());
		copy.ReplacePeriods(Periods.OrderBy(p => p.StartsOn).Select(p => new AutomaticPricePeriodData(
			p.StartsOn, p.EndsOn, p.Weekdays, p.TimeRanges.OrderBy(r => r.From).Select(r => (r.From, r.To)).ToList())));
		return copy;
	}

	/// <summary>Periodi di validità, ciascuno con i suoi giorni e le sue fasce orarie.</summary>
	public void ReplacePeriods(IEnumerable<AutomaticPricePeriodData> periods)
	{
		Periods.Clear();
		foreach (var period in periods)
			Periods.Add(AutomaticPricePeriod.Create(period));
	}
}

public sealed record AutomaticPriceData(
	string Name, string? Description, decimal Price, decimal? VatRate, VatNature? VatNature, int? IconId, long? IconAssetId,
	bool IsPurchasable, bool AppliesPerService, bool IsSectorRestricted);
