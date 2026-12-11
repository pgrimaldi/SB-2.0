using System.Globalization;
using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Text;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Localization;
using Shared.Security;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>Impostazioni › Informazioni stabilimento: la scheda pubblica gestita dallo stabilimento del token.</summary>
public sealed class PropertyInfoService
{
	private readonly IPropertyInfoRepository _repository;
	private readonly IPlatformRepository _platform;
	private readonly IMediaAssetRepository _assets;
	private readonly IPropertyFileStorage _files;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly CatalogMedia _media;
	private readonly SavePropertyInfoRequestValidator _validator;
	private readonly SetAmenitiesRequestValidator _amenitiesValidator;
	private readonly ReorderPhotosRequestValidator _reorderValidator;
	private readonly SaveBathhouseGeneralRequestValidator _generalValidator;
	private readonly SaveBathhouseServicesRequestValidator _servicesValidator;
	private readonly SaveBathhouseMediaRequestValidator _mediaValidator;
	private readonly IRichTextSanitizer _html;
	private readonly IRequestLanguage _language;

	public PropertyInfoService(
		IPropertyInfoRepository repository, IPlatformRepository platform, IMediaAssetRepository assets, IPropertyFileStorage files, IUnitOfWork unitOfWork,
		CurrentProperty property, ICurrentUser user, CatalogAudit audit, CatalogMedia media, SavePropertyInfoRequestValidator validator,
		SetAmenitiesRequestValidator amenitiesValidator, ReorderPhotosRequestValidator reorderValidator,
		SaveBathhouseGeneralRequestValidator generalValidator, SaveBathhouseServicesRequestValidator servicesValidator,
		SaveBathhouseMediaRequestValidator mediaValidator, IRichTextSanitizer html, IRequestLanguage language)
	{
		_generalValidator = generalValidator;
		_servicesValidator = servicesValidator;
		_mediaValidator = mediaValidator;
		_html = html;
		_language = language;
		_repository = repository;
		_platform = platform;
		_assets = assets;
		_files = files;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_media = media;
		_validator = validator;
		_amenitiesValidator = amenitiesValidator;
		_reorderValidator = reorderValidator;
	}

	public async Task<PropertyInfoDto> GetAsync(CancellationToken ct = default)
		=> await ToDtoAsync(await _repository.FindBathhouseAsync(await _property.IdAsync(ct), ct), ct);

	public async Task<PropertyInfoDto> SaveAsync(SavePropertyInfoRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var propertyId = await _property.IdAsync(ct);
		var property = await _repository.FindPropertyAsync(propertyId, ct) ?? throw DomainException.NotFound(CatalogErrors.PropertyNotFound);
		var bathhouse = await BathhouseAsync(propertyId, ct);

		short? countryId = null;
		if (request.CountryCode is { } code)
			countryId = await _repository.FindCountryIdAsync(code.ToUpperInvariant(), ct) ?? throw DomainException.Unprocessable(CatalogErrors.CountryNotFound);

		Codes.TryParse<PetsPolicy>(request.PetsPolicy, out var pets);
		bathhouse.Update(new BathhouseInfo(
			request.Name, _html.Sanitize(Clean(request.Description)), _html.Sanitize(Clean(request.Regulation)), Clean(request.Address), Clean(request.City), Clean(request.Cap),
			Clean(request.Province), Clean(request.Region), countryId, request.Latitude, request.Longitude, Clean(request.Phone), Clean(request.Email),
			Web(request.Website), Web(request.Facebook), Web(request.Instagram), Clean(request.Whatsapp), request.OpenHoursFrom, request.OpenHoursTo,
			request.IsFreeCancellation, request.CancellationNoticeHours, pets, Clean(request.VirtualTourUrl),
			request.CancellationPenalties?.Select(p => (p.NoticeHours, p.Percent)).ToList()), _user.UserId);

		if (request.Slug is { } slug)
		{
			if (slug != bathhouse.Slug && await _repository.SlugExistsAsync(slug, bathhouse.Id, ct))
				throw DomainException.Conflict(CatalogErrors.SlugTaken, new Dictionary<string, object?> { ["slug"] = slug });
			bathhouse.SetSlug(slug);
		}
		else if (bathhouse.Slug is null)
			bathhouse.SetSlug(await FreeSlugAsync(request.Name, bathhouse.Id, ct));

		property.Rename(request.Name);
		property.SetCountry(countryId ?? property.CountryId);
		bathhouse.AssignRegionAutomatically((await _platform.ListRegionsAsync(ct)).FirstOrDefault(r => r.Matches(bathhouse.Region))?.Id);

		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.PropertyInfoUpdated, new Dictionary<string, object?> { ["name"] = bathhouse.Name, ["slug"] = bathhouse.Slug }, ct);
		return await ToDtoAsync(bathhouse, ct);
	}

	public async Task<PropertyInfoDto> SetAmenitiesAsync(SetAmenitiesRequest request, CancellationToken ct = default)
	{
		_amenitiesValidator.EnsureValid(request);
		var codes = request.Codes.Distinct().ToList();
		var ids = await _repository.FindAmenityIdsAsync(codes, ct);
		var unknown = codes.Where(c => !ids.ContainsKey(c)).ToList();
		if (unknown.Count > 0)
			throw DomainException.NotFound(CommonErrorCodes.NotFound);

		var bathhouse = await BathhouseAsync(await _property.IdAsync(ct), ct);
		bathhouse.SetAmenities(ids.Values.ToList());
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.PropertyAmenitiesUpdated, new Dictionary<string, object?> { ["codes"] = codes }, ct);
		return await ToDtoAsync(bathhouse, ct);
	}

	// ----- Tab della pagina, ognuna con la sua versione -----

	/// <summary>Tab «Informazioni Generali».</summary>
	public async Task<BathhouseGeneralDto> GetGeneralAsync(CancellationToken ct = default)
		=> await GeneralOf(await _repository.FindBathhouseAsync(await _property.IdAsync(ct), ct), ct);

	/// <summary>
	/// Salva solo i campi della tab: posizione, tour virtuale, foto, PDF e servizi restano come sono; le trattenute restano
	/// finché la cancellazione è permessa. Restituisce la nuova versione.
	/// </summary>
	public async Task<string> SaveGeneralAsync(SaveBathhouseGeneralRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_generalValidator.EnsureValid(request);

		Bathhouse bathhouse;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			var property = await _repository.FindPropertyAsync(propertyId, ct) ?? throw DomainException.NotFound(CatalogErrors.PropertyNotFound);
			var current = await _repository.FindBathhouseAsync(propertyId, ct);
			VersionTag.EnsureMatches((await GeneralOf(current, ct)).Version, expectedVersion);

			short? countryId = null;
			if (request.Country is { } code)
				countryId = await _repository.FindCountryIdAsync(code.ToUpperInvariant(), ct) ?? throw DomainException.Unprocessable(CatalogErrors.CountryNotFound);
			var free = request.IsFreeCancellation!.Value;
			if (free && request.CancellationNoticeHours is { } notice
				&& current?.CancellationPenaltyHours.Where(h => h <= notice).Order().Cast<short?>().FirstOrDefault() is { } penalty)
				throw DomainException.Unprocessable(CatalogErrors.NoticeExceedsPenalty, new Dictionary<string, object?> { ["hours"] = penalty });

			bathhouse = current ?? NewBathhouse(propertyId);
			Codes.TryParse<PetsPolicy>(request.PetPolicy, out var pets);
			bathhouse.UpdateGeneral(new BathhouseGeneralInfo(
				request.BathhouseName!, _html.Sanitize(Clean(request.Description)), _html.Sanitize(Clean(request.Regulation)), Clean(request.Address),
				Clean(request.City), Clean(request.PostalCode), Clean(request.Province), Clean(request.Region), countryId, Clean(request.Phone),
				Clean(request.Email), Web(request.Website), Web(request.Facebook), Web(request.Instagram), Clean(request.Whatsapp),
				SaveBathhouseGeneralRequestValidator.Time(request.OpeningTime), SaveBathhouseGeneralRequestValidator.Time(request.ClosingTime),
				free, request.CancellationNoticeHours, pets), _user.UserId);
			if (bathhouse.Slug is null)
				bathhouse.SetSlug(await FreeSlugAsync(request.BathhouseName!, bathhouse.Id, ct));
			property.Rename(request.BathhouseName!);
			property.SetCountry(countryId ?? property.CountryId);
			bathhouse.AssignRegionAutomatically((await _platform.ListRegionsAsync(ct)).FirstOrDefault(r => r.Matches(bathhouse.Region))?.Id);

			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.PropertyInfoUpdated, new Dictionary<string, object?> { ["name"] = bathhouse.Name, ["slug"] = bathhouse.Slug }, ct);
		return (await GeneralOf(bathhouse, ct)).Version;
	}

	/// <summary>Tab «Servizi»: i servizi della pagina, con lo stato per lo stabilimento.</summary>
	public async Task<BathhouseServicesDto> GetServicesAsync(CancellationToken ct = default)
	{
		var bathhouse = await _repository.FindBathhouseAsync(await _property.IdAsync(ct), ct);
		var page = await _repository.ListSettingsAmenitiesAsync(ct);
		var selected = Selected(bathhouse);
		var icons = await _media.UrlsAsync(page.Select(a => a.IconAssetId), ct);
		var services = page.Select(a => new BathhouseServiceDto(
			a.Id, Translations.Pick(a.Translations, t => t.Culture, t => t.Name, _language.Language, a.Name), Codes.Of(a.SettingsSection!.Value),
			icons.UrlOf(a.IconAssetId), selected.Contains(a.Id))).ToList();
		return new BathhouseServicesDto(services, ServicesVersion(page, selected));
	}

	/// <summary>
	/// Ogni voce decide da sola (true = offerto, false = no); i servizi non in lista, anche quelli che la pagina non
	/// mostra, restano come sono. Restituisce la nuova versione.
	/// </summary>
	public async Task<string> SaveServicesAsync(SaveBathhouseServicesRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_servicesValidator.EnsureValid(request);

		Bathhouse bathhouse;
		IReadOnlyList<Amenity> page;
		HashSet<int> selected;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			page = await _repository.ListSettingsAmenitiesAsync(ct);
			var current = await _repository.FindBathhouseAsync(propertyId, ct);
			VersionTag.EnsureMatches(ServicesVersion(page, Selected(current)), expectedVersion);

			var pageIds = page.Select(a => a.Id).ToHashSet();
			var items = request.Services!;
			if (items.Any(i => i?.IdService is not { } id || !pageIds.Contains(id)))
				throw DomainException.NotFound(CommonErrorCodes.NotFound);

			bathhouse = current ?? NewBathhouse(propertyId);
			var add = items.Where(i => i!.IsSelected == true).Select(i => i!.IdService!.Value).ToList();
			var remove = items.Where(i => i!.IsSelected == false).Select(i => i!.IdService!.Value).ToList();
			selected = Selected(current).Union(add).Except(remove).ToHashSet();
			bathhouse.ChangeAmenities(add, remove);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		var codes = await _repository.FindAmenityCodesAsync(selected.ToList(), ct);
		await RecordAsync(AuditActionCodes.Catalog.PropertyAmenitiesUpdated, new Dictionary<string, object?> { ["codes"] = codes }, ct);
		return ServicesVersion(page, selected);
	}

	/// <summary>Tab «Media»: immagini, tour virtuale, posizione e PDF.</summary>
	public async Task<BathhouseMediaDto> GetMediaAsync(CancellationToken ct = default)
	{
		var b = await _repository.FindBathhouseAsync(await _property.IdAsync(ct), ct);
		var version = LocationVersion(b);
		if (b is null)
			return new BathhouseMediaDto(null, [], null, null, null, null, null, null, null, version);

		var info = await ToDtoAsync(b, ct);
		return new BathhouseMediaDto(
			info.MainPhotoUrl, info.Photos.Select(p => new BathhousePhotoDto(p.Id, p.Url)).ToList(), info.VirtualTourUrl, info.Latitude, info.Longitude,
			info.PriceListPdf?.Url, info.PriceListPdf?.FileName, info.MenuPdf?.Url, info.MenuPdf?.FileName, version);
	}

	/// <summary>Salva tour virtuale e posizione; foto e PDF non passano da qui. Restituisce la nuova versione.</summary>
	public async Task<string> SaveMediaAsync(SaveBathhouseMediaRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_mediaValidator.EnsureValid(request);

		Bathhouse bathhouse;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			var current = await _repository.FindBathhouseAsync(propertyId, ct);
			VersionTag.EnsureMatches(LocationVersion(current), expectedVersion);

			bathhouse = current ?? NewBathhouse(propertyId);
			bathhouse.UpdateLocation(Clean(request.VirtualTourUrl), request.Latitude, request.Longitude, _user.UserId);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.PropertyInfoUpdated, new Dictionary<string, object?> { ["name"] = bathhouse.Name, ["slug"] = bathhouse.Slug }, ct);
		return LocationVersion(bathhouse);
	}

	private Bathhouse NewBathhouse(long propertyId)
	{
		var bathhouse = Bathhouse.Create(propertyId, _user.UserId);
		_repository.AddBathhouse(bathhouse);
		return bathhouse;
	}

	/// <summary>I campi della tab Informazioni Generali; la versione è l'hash dei campi stessi.</summary>
	private async Task<BathhouseGeneralDto> GeneralOf(Bathhouse? b, CancellationToken ct)
	{
		var dto = b is null
			? new BathhouseGeneralDto(null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
				false, null, Codes.Of(PetsPolicy.OnRequest), null, "")
			: new BathhouseGeneralDto(
				b.Name, b.Address, b.Cap, b.City, b.Province, b.Region,
				b.CountryId is { } countryId ? await _repository.FindCountryCodeAsync(countryId, ct) : null,
				b.Phone, b.Whatsapp, b.Email, b.Website, b.Facebook, b.Instagram, b.Description,
				b.OpenHoursFrom?.ToString(SaveBathhouseGeneralRequestValidator.TimeFormat, CultureInfo.InvariantCulture),
				b.OpenHoursTo?.ToString(SaveBathhouseGeneralRequestValidator.TimeFormat, CultureInfo.InvariantCulture),
				b.CancellationPolicy.IsFreeCancellation, b.CancellationPolicy.NoticeHours, Codes.Of(b.PetsPolicy), b.Regulation, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	private static HashSet<int> Selected(Bathhouse? b) => b?.Amenities.Select(a => a.AmenityId).ToHashSet() ?? [];

	/// <summary>Versione della tab Servizi: quali servizi della pagina sono offerti; non cambia con lingua, nomi e icone.</summary>
	private static string ServicesVersion(IReadOnlyList<Amenity> page, HashSet<int> selected)
		=> VersionTag.FromHash(page.Where(a => selected.Contains(a.Id)).Select(a => a.Id).Order().ToList());

	/// <summary>Versione della tab Media: tour virtuale e posizione (scritte senza zeri finali, come le rilegge il database).</summary>
	private static string LocationVersion(Bathhouse? b)
		=> VersionTag.FromHash(new[]
		{
			b?.VirtualTourUrl,
			b?.Latitude?.ToString("0.######", CultureInfo.InvariantCulture),
			b?.Longitude?.ToString("0.######", CultureInfo.InvariantCulture),
		});

	public async Task<PropertyInfoDto> UploadMainPhotoAsync(UploadedFile file, CancellationToken ct = default)
	{
		UploadRules.EnsureImage(file.ContentType, file.Length);
		var (bathhouse, asset) = await StoreAsync(file, MediaKind.Photo, ct);
		bathhouse.SetMainPhoto(asset.Id);
		return await SavePhotosAsync(bathhouse, "main_photo_uploaded", ct);
	}

	public async Task<PropertyInfoDto> RemoveMainPhotoAsync(CancellationToken ct = default)
	{
		var bathhouse = await BathhouseAsync(await _property.IdAsync(ct), ct);
		bathhouse.SetMainPhoto(null);
		return await SavePhotosAsync(bathhouse, "main_photo_removed", ct);
	}

	public async Task<PropertyInfoDto> AddPhotoAsync(UploadedFile file, CancellationToken ct = default)
	{
		UploadRules.EnsureImage(file.ContentType, file.Length);
		var current = await _repository.FindBathhouseAsync(await _property.IdAsync(ct), ct);
		if (current?.Photos.Count >= Bathhouse.MaxPhotos)
			throw DomainException.Unprocessable(CatalogErrors.GalleryFull, new Dictionary<string, object?> { ["max"] = Bathhouse.MaxPhotos });

		var (bathhouse, asset) = await StoreAsync(file, MediaKind.Photo, ct);
		bathhouse.AddPhoto(asset.Id);
		return await SavePhotosAsync(bathhouse, "photo_added", ct);
	}

	public async Task<PropertyInfoDto> ReorderPhotosAsync(ReorderPhotosRequest request, CancellationToken ct = default)
	{
		_reorderValidator.EnsureValid(request);
		var bathhouse = await BathhouseAsync(await _property.IdAsync(ct), ct);
		var photos = bathhouse.Photos.ToDictionary(p => p.PublicId);
		if (request.Ids.Count != photos.Count || request.Ids.Any(id => !photos.ContainsKey(id)))
			throw DomainException.Unprocessable(CatalogErrors.PhotoNotFound);

		// La posizione è unica nella galleria e il vincolo non è differibile: prima fuori dall'intervallo, poi al posto giusto.
		foreach (var photo in photos.Values)
			photo.MoveTo((short)(photo.SortOrder + Bathhouse.MaxPhotos + 1000));
		await _unitOfWork.SaveChangesAsync(ct);
		for (var i = 0; i < request.Ids.Count; i++)
			photos[request.Ids[i]].MoveTo((short)i);
		return await SavePhotosAsync(bathhouse, "photos_reordered", ct);
	}

	public async Task<PropertyInfoDto> DeletePhotoAsync(Guid id, CancellationToken ct = default)
	{
		var bathhouse = await BathhouseAsync(await _property.IdAsync(ct), ct);
		var photo = bathhouse.Photos.FirstOrDefault(p => p.PublicId == id) ?? throw DomainException.NotFound(CatalogErrors.PhotoNotFound);
		bathhouse.Photos.Remove(photo);
		return await SavePhotosAsync(bathhouse, "photo_deleted", ct);
	}

	public async Task<PropertyInfoDto> UploadDocumentAsync(PropertyDocument document, UploadedFile file, CancellationToken ct = default)
	{
		UploadRules.EnsurePdf(file.ContentType, file.Length);
		var (bathhouse, asset) = await StoreAsync(file, MediaKind.Pdf, ct);
		SetDocument(bathhouse, document, asset.Id);
		return await SaveDocumentsAsync(bathhouse, document, "uploaded", ct);
	}

	public async Task<PropertyInfoDto> RemoveDocumentAsync(PropertyDocument document, CancellationToken ct = default)
	{
		var bathhouse = await BathhouseAsync(await _property.IdAsync(ct), ct);
		SetDocument(bathhouse, document, null);
		return await SaveDocumentsAsync(bathhouse, document, "removed", ct);
	}

	private static void SetDocument(Bathhouse bathhouse, PropertyDocument document, long? assetId)
	{
		if (document == PropertyDocument.Menu)
			bathhouse.SetMenuPdf(assetId);
		else
			bathhouse.SetPriceListPdf(assetId);
	}

	private async Task<(Bathhouse Bathhouse, MediaAsset Asset)> StoreAsync(UploadedFile file, MediaKind kind, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		var bathhouse = await BathhouseAsync(propertyId, ct);
		var stored = await _files.SaveAsync(file.FileName, file.Content, file.ContentType, ct);
		var asset = MediaAsset.Upload(stored.Ref, kind, stored.Sha256, stored.ByteSize, stored.ContentType, propertyId);
		_assets.Add(asset);
		await _unitOfWork.SaveChangesAsync(ct);
		return (bathhouse, asset);
	}

	private async Task<PropertyInfoDto> SavePhotosAsync(Bathhouse bathhouse, string operation, CancellationToken ct)
	{
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.PropertyPhotosUpdated, new Dictionary<string, object?> { ["operation"] = operation }, ct);
		return await ToDtoAsync(bathhouse, ct);
	}

	private async Task<PropertyInfoDto> SaveDocumentsAsync(Bathhouse bathhouse, PropertyDocument document, string operation, CancellationToken ct)
	{
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.PropertyDocumentsUpdated, new Dictionary<string, object?>
		{
			["document"] = document == PropertyDocument.Menu ? "menu" : "price_list",
			["operation"] = operation,
		}, ct);
		return await ToDtoAsync(bathhouse, ct);
	}

	/// <summary>La scheda nasce al primo salvataggio.</summary>
	private async Task<Bathhouse> BathhouseAsync(long propertyId, CancellationToken ct)
	{
		var bathhouse = await _repository.FindBathhouseAsync(propertyId, ct);
		if (bathhouse is null)
		{
			bathhouse = Bathhouse.Create(propertyId, _user.UserId);
			_repository.AddBathhouse(bathhouse);
		}
		return bathhouse;
	}

	private async Task<string> FreeSlugAsync(string name, long exceptId, CancellationToken ct)
	{
		var baseSlug = Slugs.From(name);
		var slug = baseSlug;
		for (var i = 2; await _repository.SlugExistsAsync(slug, exceptId, ct); i++)
			slug = $"{baseSlug}-{i}";
		return slug;
	}

	/// <summary>Informazioni della vetrina come le vede il gestore; le usa anche la scheda pubblica.</summary>
	public Task<PropertyInfoDto> DescribeAsync(Bathhouse? b, CancellationToken ct = default) => ToDtoAsync(b, ct);

	private async Task<PropertyInfoDto> ToDtoAsync(Bathhouse? b, CancellationToken ct)
	{
		if (b is null)
			return new PropertyInfoDto(
				null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
				false, null, Codes.Of(PetsPolicy.OnRequest), null, null, [], null, null, [], []);

		var photos = b.Photos.OrderBy(p => p.SortOrder).ToList();
		var urls = await _media.UrlsAsync(photos.Select(p => (long?)p.MediaAssetId).Append(b.MainPhotoId).Append(b.MenuPdfId).Append(b.PriceListPdfId), ct);
		var refs = await _assets.FindRefsAsync(new[] { b.MenuPdfId, b.PriceListPdfId }.Where(i => i is not null).Select(i => i!.Value).ToList(), ct);

		DocumentDto? Document(long? id) => id is { } value
			? new DocumentDto(refs.TryGetValue(value, out var r) ? Path.GetFileName(r.Path) : "file.pdf", urls.UrlOf(value))
			: null;

		return new PropertyInfoDto(
			b.Name, b.Slug, b.Description, b.Regulation, b.Address, b.City, b.Cap, b.Province, b.Region,
			b.CountryId is { } countryId ? await _repository.FindCountryCodeAsync(countryId, ct) : null,
			b.Latitude, b.Longitude, b.Phone, b.Email, b.Website, b.Facebook, b.Instagram, b.Whatsapp, b.OpenHoursFrom, b.OpenHoursTo,
			b.CancellationPolicy.IsFreeCancellation, b.CancellationPolicy.NoticeHours, Codes.Of(b.PetsPolicy), b.VirtualTourUrl,
			urls.UrlOf(b.MainPhotoId), photos.Select(p => new PhotoDto(p.PublicId, urls.UrlOf(p.MediaAssetId), p.SortOrder)).ToList(),
			Document(b.MenuPdfId), Document(b.PriceListPdfId),
			await _repository.FindAmenityCodesAsync(b.Amenities.Select(a => a.AmenityId).ToList(), ct),
			b.CancellationPenaltyHours.Zip(b.CancellationPenaltyPercents, (h, p) => new CancellationPenaltyDto(h, p)).ToList());
	}

	private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

	private static string? Web(string? value) => SavePropertyInfoRequestValidator.NormalizeWebAddress(Clean(value));

	private Task RecordAsync(string actionCode, IReadOnlyDictionary<string, object?> metadata, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.Property, _property.PublicId, metadata, ct);
}
