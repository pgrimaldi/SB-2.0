using Module.Catalog.Domain.Enums;
using Shared.Contracts;
using Shared.Localization;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Servizio (bar/normale/a fascia oraria) venduto da uno stabilimento a corredo della prenotazione.
/// Aggregate root del cluster "servizi venduti": varianti, traduzioni, opzioni di prenotazione, prezzi per periodo,
/// file/settori e fasce orarie si scrivono sempre insieme al servizio.
/// </summary>
public sealed class ServiceSaleItem : IAuditable, ISoftDeletable
{
	public const int NameMaxLength = 255;
	public const int MaxVariants = 50;
	public const int MaxBookingOptions = 20;

	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long PropertyId { get; private set; }
	public ServiceSaleKind Kind { get; private set; }
	/// <summary>Lingua di <see cref="Name"/> e <see cref="Description"/>; le altre lingue stanno nelle traduzioni.</summary>
	public AppLanguage DefaultLanguage { get; private set; }
	public string Name { get; private set; } = null!;
	public string? Description { get; private set; }
	public BarCategory? Category { get; private set; }
	public decimal Price { get; private set; }
	/// <summary>Aliquota IVA in percentuale; null con <see cref="VatNature"/> = esente.</summary>
	public decimal? VatRate { get; private set; }
	public VatNature? VatNature { get; private set; }
	public int? IconId { get; private set; }
	public long? IconAssetId { get; private set; }
	/// <summary>«Abilita acquisto online».</summary>
	public bool IsPurchasable { get; private set; }
	/// <summary>«Metti in evidenza»: proposto al cliente quando prenota la spiaggia.</summary>
	public bool IsHighlighted { get; private set; }
	/// <summary>«Abilita variazioni di prezzo per periodo»: valgono i prezzi di <see cref="PeriodPrices"/>.</summary>
	public bool HasPeriodPrices { get; private set; }
	/// <summary>Acquistabile solo nelle file/settori di <see cref="Sectors"/>.</summary>
	public bool IsSectorRestricted { get; private set; }
	public Allergen[] Allergens { get; private set; } = [];
	/// <summary>Servizi orari: «Fasce orarie fisse» (le fasce di <see cref="TimeSlots"/> con inizio e fine).</summary>
	public bool HasFixedTimeSlots { get; private set; }

	/// <summary>
	/// Giorni della settimana in cui il servizio e' attivo.
	/// Array e non tabella figlia: e' un insieme di al piu' sette valori, sempre letto e scritto per
	/// intero insieme al padre, senza FK in ingresso e senza dato di audit per riga. Giorni e orari si
	/// impostano nelle opzioni di prenotazione.
	/// </summary>
	public Weekday[] ActiveWeekdays { get; private set; } = [];
	public TimeOnly? HourFrom { get; private set; }
	public TimeOnly? HourTo { get; private set; }
	public Guid? CreatedByUserId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public ICollection<ServiceSaleItemTimeSlot> TimeSlots { get; private set; } = new List<ServiceSaleItemTimeSlot>();
	public ICollection<ServiceHourlyOption> HourlyOptions { get; private set; } = new List<ServiceHourlyOption>();
	public ICollection<ServiceSaleItemVariant> Variants { get; private set; } = new List<ServiceSaleItemVariant>();
	public ICollection<ServiceSaleItemTranslation> Translations { get; private set; } = new List<ServiceSaleItemTranslation>();
	public ICollection<ServiceBookingOption> BookingOptions { get; private set; } = new List<ServiceBookingOption>();
	public ICollection<ServiceSaleItemPeriodPrice> PeriodPrices { get; private set; } = new List<ServiceSaleItemPeriodPrice>();
	public ICollection<ServiceSaleItemSector> Sectors { get; private set; } = new List<ServiceSaleItemSector>();

	private ServiceSaleItem() { }

	public static ServiceSaleItem Create(long propertyId, ServiceSaleKind kind, Guid? createdBy) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = propertyId,
		Kind = kind,
		CreatedByUserId = createdBy,
	};

	public void Update(ServiceSaleItemData d)
	{
		if (d.VatRate is null == d.VatNature is null)
			throw new ArgumentException("Un'aliquota oppure la natura dell'esenzione.", nameof(d));
		if (d.Category is not null && Kind != ServiceSaleKind.Bar)
			throw new ArgumentException("La categoria vale solo per i servizi bar.", nameof(d));

		Name = d.Name.Trim();
		Description = d.Description;
		Category = d.Category;
		Price = d.Price;
		VatRate = d.VatRate;
		VatNature = d.VatNature;
		IconId = d.IconId;
		IconAssetId = d.IconAssetId;
		IsPurchasable = d.IsPurchasable;
		IsHighlighted = d.IsHighlighted;
		HasPeriodPrices = d.HasPeriodPrices;
		IsSectorRestricted = d.IsSectorRestricted;
		Allergens = Kind == ServiceSaleKind.Bar ? d.Allergens.Distinct().Order().ToArray() : [];
	}

	/// <summary>Dati della tab Info Generali: nome e descrizione nella lingua principale, categoria (solo bar), icona o immagine.</summary>
	public void UpdateGeneral(string name, string? description, BarCategory? category, int? iconId, long? iconAssetId, bool isHighlighted)
	{
		if (category is not null && Kind != ServiceSaleKind.Bar)
			throw new ArgumentException("La categoria vale solo per i servizi bar.", nameof(category));
		Name = name.Trim();
		Description = description;
		Category = category;
		IconId = iconId;
		IconAssetId = iconAssetId;
		IsHighlighted = isHighlighted;
	}

	/// <summary>Dati della tab Prezzi del servizio (senza figli).</summary>
	public void UpdatePrices(decimal price, decimal? vatRate, VatNature? vatNature, bool isPurchasable, bool hasPeriodPrices, bool isSectorRestricted)
	{
		if (vatRate is null == vatNature is null)
			throw new ArgumentException("Un'aliquota oppure la natura dell'esenzione.", nameof(vatRate));
		Price = price;
		VatRate = vatRate;
		VatNature = vatNature;
		IsPurchasable = isPurchasable;
		HasPeriodPrices = hasPeriodPrices;
		IsSectorRestricted = isSectorRestricted;
	}

	/// <summary>Varianti (solo bar), nell'ordine ricevuto.</summary>
	public void ReplaceVariants(IReadOnlyList<(string Name, decimal Price)> variants)
	{
		Variants.Clear();
		if (Kind != ServiceSaleKind.Bar)
			return;
		for (var i = 0; i < variants.Count; i++)
			Variants.Add(ServiceSaleItemVariant.Create(variants[i].Name, variants[i].Price, (short)i));
	}

	/// <summary>Traduzioni per lingua: aggiornate sul posto, tolte quelle non più presenti.</summary>
	public void SetDefaultLanguage(AppLanguage language) => DefaultLanguage = language;

	public void SetTranslations(IReadOnlyDictionary<AppLanguage, (string Name, string? Description)> translations)
	{
		foreach (var removed in Translations.Where(t => !translations.ContainsKey(t.Language)).ToList())
			Translations.Remove(removed);
		foreach (var (language, (name, description)) in translations)
		{
			var current = Translations.FirstOrDefault(t => t.Language == language);
			if (current is null)
				Translations.Add(ServiceSaleItemTranslation.Create(language, name, description));
			else
				current.Update(name, description);
		}
	}

	/// <summary>Opzioni di prenotazione; per i servizi orari ognuna può portare la sua disponibilità (vedi <see cref="ReplaceHourly"/>).</summary>
	public void ReplaceBookingOptions(IReadOnlyList<ServiceBookingOptionData> options)
	{
		BookingOptions.Clear();
		for (var i = 0; i < options.Count; i++)
			BookingOptions.Add(ServiceBookingOption.Create(options[i], (short)i));
	}

	public void SetPeriodPrices(IReadOnlyDictionary<short, decimal> prices)
	{
		foreach (var removed in PeriodPrices.Where(p => !prices.ContainsKey(p.TariffPeriodGroup)).ToList())
			PeriodPrices.Remove(removed);
		foreach (var (period, price) in prices)
		{
			var current = PeriodPrices.FirstOrDefault(p => p.TariffPeriodGroup == period);
			if (current is null)
				PeriodPrices.Add(ServiceSaleItemPeriodPrice.Create(period, price));
			else
				current.SetPrice(price);
		}
	}

	public void SetSectors(IReadOnlyCollection<long> sectorIds)
	{
		foreach (var removed in Sectors.Where(s => !sectorIds.Contains(s.SectorId)).ToList())
			Sectors.Remove(removed);
		foreach (var added in sectorIds.Where(id => Sectors.All(s => s.SectorId != id)))
			Sectors.Add(ServiceSaleItemSector.Create(added));
	}

	/// <summary>Servizi orari: durate prenotabili con il loro prezzo e, con le fasce fisse, inizio e fine.</summary>
	/// <summary>
	/// Disponibilità e prezzi di un servizio orario: quelle dei prezzi (per periodo tariffario, o con periodo null) e quelle
	/// delle opzioni di prenotazione, da chiamare dopo <see cref="ReplaceBookingOptions"/>. Le durate si ricreano.
	/// </summary>
	public void ReplaceHourly(IReadOnlyList<(short? PeriodKey, HourlyOptionData Option)> prices, IReadOnlyList<ServiceBookingOptionData> bookingOptions)
	{
		TimeSlots.Clear();
		HourlyOptions.Clear();
		if (Kind != ServiceSaleKind.Hourly)
			return;
		short order = 0;
		foreach (var (periodKey, option) in prices)
			AddHourly(option, periodKey, null, order++);
		var booking = BookingOptions.OrderBy(o => o.SortOrder).ToList();
		for (var i = 0; i < bookingOptions.Count && i < booking.Count; i++)
			foreach (var option in bookingOptions[i].Hourly ?? [])
				AddHourly(option, null, booking[i], order++);
		HasFixedTimeSlots = HourlyOptions.Any(o => o.HasFixedTimeSlots);
	}

	/// <summary>
	/// Disponibilità dei prezzi di un servizio orario (per periodo tariffario, o senza periodo), aggiornate sul posto (vedi
	/// <see cref="SyncHourly"/>).
	/// </summary>
	/// <returns>Le durate tolte.</returns>
	public IReadOnlyList<ServiceSaleItemTimeSlot> SyncPriceHourly(IReadOnlyList<(short? PeriodKey, HourlyOptionData Option)> prices)
	{
		if (Kind != ServiceSaleKind.Hourly)
			return [];
		var existing = HourlyOptions.Where(o => o.BookingOption is null && o.BookingOptionId is null).ToList();
		var removed = SyncHourly(existing, prices.Select(p => (p.PeriodKey, (ServiceBookingOption?)null, p.Option)).ToList());
		HasFixedTimeSlots = HourlyOptions.Any(o => o.HasFixedTimeSlots);
		return removed;
	}

	/// <summary>
	/// Opzioni di prenotazione aggiornate sul posto, una per posizione; per i servizi orari anche le loro disponibilità (vedi
	/// <see cref="SyncHourly"/>).
	/// </summary>
	/// <returns>Le durate tolte.</returns>
	public IReadOnlyList<ServiceSaleItemTimeSlot> SyncBookingOptions(IReadOnlyList<ServiceBookingOptionData> options)
	{
		var current = BookingOptions.OrderBy(o => o.SortOrder).ToList();
		var targets = new List<ServiceBookingOption>();
		for (var i = 0; i < options.Count; i++)
		{
			if (i < current.Count)
			{
				current[i].Update(options[i], (short)i);
				targets.Add(current[i]);
			}
			else
			{
				var created = ServiceBookingOption.Create(options[i], (short)i);
				BookingOptions.Add(created);
				targets.Add(created);
			}
		}
		var removed = new List<ServiceSaleItemTimeSlot>();
		if (Kind == ServiceSaleKind.Hourly)
		{
			var existing = HourlyOptions.Where(o => o.BookingOption is not null || o.BookingOptionId is not null).ToList();
			removed.AddRange(SyncHourly(existing, options
				.SelectMany((o, i) => (o.Hourly ?? []).Select(h => ((short?)null, (ServiceBookingOption?)targets[i], h))).ToList()));
			HasFixedTimeSlots = HourlyOptions.Any(o => o.HasFixedTimeSlots);
		}
		foreach (var leftover in current.Skip(options.Count))
			BookingOptions.Remove(leftover);
		return removed;
	}

	/// <summary>
	/// Una disponibilità tiene la sua riga se resta nella stessa posizione dello stesso gruppo (periodo tariffario o opzione di
	/// prenotazione). Una durata tiene la sua riga, e quindi il suo id, se arriva con il suo id oppure con la stessa durata nella
	/// stessa disponibilità; una durata nuova spenta e senza prezzo non si salva.
	/// </summary>
	private List<ServiceSaleItemTimeSlot> SyncHourly(
		List<ServiceHourlyOption> existing, IReadOnlyList<(short? PeriodKey, ServiceBookingOption? Booking, HourlyOptionData Data)> incoming)
	{
		var groups = existing.GroupBy(o => (o.BookingOption is null ? o.PeriodGroupKey : null, o.BookingOption))
			.ToDictionary(g => g.Key, g => new Queue<ServiceHourlyOption>(g.OrderBy(o => o.SortOrder)));
		var orders = new Dictionary<(short?, ServiceBookingOption?), short>();
		var wanted = new List<(ServiceHourlyOption Option, HourlySlotData Slot, bool IsCustom, short Order)>();
		var kept = new HashSet<ServiceHourlyOption>();
		foreach (var (periodKey, booking, data) in incoming)
		{
			var key = (booking is null ? periodKey : null, booking);
			var order = orders.GetValueOrDefault(key);
			orders[key] = (short)(order + 1);
			ServiceHourlyOption option;
			if (groups.TryGetValue(key, out var queue) && queue.Count > 0)
			{
				option = queue.Dequeue();
				option.Update(data, periodKey, booking, order);
			}
			else
			{
				option = ServiceHourlyOption.Create(data, periodKey, booking, order);
				HourlyOptions.Add(option);
			}
			kept.Add(option);
			short slotOrder = 0;
			foreach (var slot in data.Slots)
				wanted.Add((option, slot, false, slotOrder++));
			if (data.Custom is { } custom)
				wanted.Add((option, custom, true, slotOrder));
		}

		var current = existing.SelectMany(o => o.Slots.Where(s => s.DeletedAt is null).Select(s => (Owner: o, Slot: s))).ToList();
		var matches = new Dictionary<int, ServiceSaleItemTimeSlot>();
		var used = new HashSet<ServiceSaleItemTimeSlot>();
		for (var i = 0; i < wanted.Count; i++)
			if (wanted[i].Slot.Id is { } id && current.FirstOrDefault(c => c.Slot.PublicId == id && !used.Contains(c.Slot)).Slot is { } byId)
			{
				matches[i] = byId;
				used.Add(byId);
			}
		for (var i = 0; i < wanted.Count; i++)
		{
			if (matches.ContainsKey(i))
				continue;
			var (option, slot, isCustom, _) = wanted[i];
			var sameDuration = current.FirstOrDefault(c => c.Owner == option && !used.Contains(c.Slot) && c.Slot.IsCustom == isCustom
				&& (isCustom || c.Slot.DurationMinutes == slot.DurationMinutes)).Slot;
			if (sameDuration is not null)
			{
				matches[i] = sameDuration;
				used.Add(sameDuration);
			}
		}

		for (var i = 0; i < wanted.Count; i++)
		{
			var (option, slot, isCustom, order) = wanted[i];
			if (matches.TryGetValue(i, out var row))
			{
				row.Update(slot, isCustom, order);
				var owner = current.First(c => c.Slot == row).Owner;
				if (owner != option)
				{
					owner.Slots.Remove(row);
					option.Slots.Add(row);
				}
			}
			else if (slot.IsEnabled || slot.Price is not null)
			{
				row = ServiceSaleItemTimeSlot.Create(slot, isCustom, order);
				option.Slots.Add(row);
				TimeSlots.Add(row);
			}
		}

		var removed = current.Where(c => !used.Contains(c.Slot)).ToList();
		foreach (var (owner, slot) in removed)
		{
			owner.Slots.Remove(slot);
			TimeSlots.Remove(slot);
		}
		foreach (var leftover in existing.Where(o => !kept.Contains(o)))
			HourlyOptions.Remove(leftover);
		return removed.Select(r => r.Slot).ToList();
	}

	/// <summary>Copia con un altro nome (e altri nomi tradotti): stessi dati, figli compresi, e la stessa icona o immagine.</summary>
	public ServiceSaleItem CopyAs(string name, IReadOnlyDictionary<AppLanguage, string> translatedNames, Guid? createdBy)
	{
		var copy = Create(PropertyId, Kind, createdBy);
		copy.DefaultLanguage = DefaultLanguage;
		copy.Update(new ServiceSaleItemData(
			name, Description, Category, Price, VatRate, VatNature, IconId, IconAssetId, IsPurchasable, IsHighlighted, HasPeriodPrices,
			IsSectorRestricted, Allergens));
		copy.ReplaceVariants(Variants.OrderBy(v => v.SortOrder).Select(v => (v.Name, v.Price)).ToList());
		copy.SetTranslations(Translations.ToDictionary(t => t.Language, t => (translatedNames.GetValueOrDefault(t.Language, t.Name), t.Description)));
		copy.SetPeriodPrices(PeriodPrices.ToDictionary(p => p.TariffPeriodGroup, p => p.Price));
		copy.SetSectors(Sectors.Select(s => s.SectorId).ToList());
		var bookingData = BookingOptions.OrderBy(o => o.SortOrder)
			.Select(o => o.ToData(HourlyOptions.Where(h => h.BookingOption == o).OrderBy(h => h.SortOrder).Select(h => h.ToData()).ToList()))
			.ToList();
		copy.ReplaceBookingOptions(bookingData);
		copy.ReplaceHourly(HourlyOptions.Where(h => h.BookingOption is null && h.BookingOptionId is null)
			.OrderBy(h => h.PeriodGroupKey).ThenBy(h => h.SortOrder).Select(h => (h.PeriodGroupKey, h.ToData())).ToList(), bookingData);
		return copy;
	}

	private void AddHourly(HourlyOptionData data, short? periodKey, ServiceBookingOption? bookingOption, short sortOrder)
	{
		var option = ServiceHourlyOption.Create(data, periodKey, bookingOption, sortOrder);
		HourlyOptions.Add(option);
		var slots = data.Slots.Select(s => (Slot: s, IsCustom: false)).ToList();
		if (data.Custom is { } custom)
			slots.Add((custom, true));
		foreach (var (slot, isCustom) in slots)
		{
			var row = ServiceSaleItemTimeSlot.Create(slot, isCustom, (short)TimeSlots.Count);
			option.Slots.Add(row);
			TimeSlots.Add(row);
		}
	}
}

public sealed record ServiceSaleItemData(
	string Name, string? Description, BarCategory? Category, decimal Price, decimal? VatRate, VatNature? VatNature, int? IconId,
	long? IconAssetId, bool IsPurchasable, bool IsHighlighted, bool HasPeriodPrices, bool IsSectorRestricted,
	IReadOnlyList<Allergen> Allergens);
