namespace Module.Catalog.Application.Dtos;

/// <summary>Pagina «Informazioni stabilimento»: dati della scheda pubblica, foto, PDF e dotazioni.</summary>
/// <param name="Slug">Ultima parte dell'indirizzo della pagina pubblica.</param>
/// <param name="PetsPolicy">allowed, not_allowed, on_request.</param>
/// <param name="AmenityCodes">Dotazioni dichiarate (codici di <c>GET /lookups/amenity-categories</c>).</param>
public sealed record PropertyInfoDto(
	string? Name, string? Slug, string? Description, string? Regulation, string? Address, string? City, string? Cap,
	string? Province, string? Region, string? CountryCode, decimal? Latitude, decimal? Longitude, string? Phone, string? Email,
	string? Website, string? Facebook, string? Instagram, string? Whatsapp, TimeOnly? OpenHoursFrom, TimeOnly? OpenHoursTo,
	bool IsFreeCancellation, short? CancellationNoticeHours, string PetsPolicy, string? VirtualTourUrl,
	string? MainPhotoUrl, IReadOnlyList<PhotoDto> Photos, DocumentDto? MenuPdf, DocumentDto? PriceListPdf,
	IReadOnlyList<string> AmenityCodes, IReadOnlyList<CancellationPenaltyDto> CancellationPenalties);

/// <summary>
/// Trattenuta sull'annullamento online: annullando con meno di <paramref name="NoticeHours"/> ore di anticipo si trattiene
/// <paramref name="Percent"/> del pagato. Oltre il preavviso di cancellazione non si annulla più.
/// </summary>
/// <param name="NoticeHours">3, 12, 24, 48, 72, 168 (una settimana); più del preavviso di cancellazione.</param>
public sealed record CancellationPenaltyDto(short NoticeHours, short Percent);

public sealed record PhotoDto(Guid Id, string? Url, short SortOrder);

public sealed record DocumentDto(string FileName, string? Url);

/// <param name="Slug">null = generato dal nome alla prima pubblicazione, poi invariato.</param>
/// <param name="IsFreeCancellation">Il cliente può annullare online; false = cancellazione non permessa.</param>
/// <param name="CancellationNoticeHours">Ore di preavviso entro cui si annulla: 3, 12, 24, 48, 72, 168 (una settimana).</param>
/// <param name="CancellationPenalties">Trattenute, al massimo due (con la cancellazione permessa).</param>
public sealed record SavePropertyInfoRequest(
	string Name, string? Slug, string? Description, string? Regulation, string? Address, string? City, string? Cap,
	string? Province, string? Region, string? CountryCode, decimal? Latitude, decimal? Longitude, string? Phone, string? Email,
	string? Website, string? Facebook, string? Instagram, string? Whatsapp, TimeOnly? OpenHoursFrom, TimeOnly? OpenHoursTo,
	bool IsFreeCancellation, short? CancellationNoticeHours, string PetsPolicy, string? VirtualTourUrl,
	IReadOnlyList<CancellationPenaltyDto>? CancellationPenalties = null);

public sealed record SetAmenitiesRequest(IReadOnlyList<string> Codes);

/// <summary>Tab «Informazioni Generali» di Impostazioni › Informazioni stabilimento.</summary>
/// <param name="Country">Codice ISO a due lettere, maiuscolo.</param>
/// <param name="OpeningTime">Orario <c>HH:mm</c>.</param>
/// <param name="PetPolicy">allowed, not_allowed, on_request.</param>
/// <param name="Version">Da rimandare in <c>If-Match</c> salvando la tab.</param>
public sealed record BathhouseGeneralDto(
	string? BathhouseName, string? Address, string? PostalCode, string? City, string? Province, string? Region, string? Country,
	string? Phone, string? Whatsapp, string? Email, string? Website, string? Facebook, string? Instagram, string? Description,
	string? OpeningTime, string? ClosingTime, bool IsFreeCancellation, short? CancellationNoticeHours, string PetPolicy,
	string? Regulation, string Version);

/// <summary>Salvataggio della tab «Informazioni Generali»: tutti i campi della tab, cambiati o no.</summary>
public sealed record SaveBathhouseGeneralRequest(
	string? BathhouseName, string? Address, string? PostalCode, string? City, string? Province, string? Region, string? Country,
	string? Phone, string? Whatsapp, string? Email, string? Website, string? Facebook, string? Instagram, string? Description,
	string? OpeningTime, string? ClosingTime, bool? IsFreeCancellation, short? CancellationNoticeHours, string? PetPolicy,
	string? Regulation);

/// <summary>Un servizio della tab «Servizi».</summary>
/// <param name="CategoryCode">Sezione della pagina: accessibility_comfort, sport_activities, food_extra, beach.</param>
/// <param name="IsSelected">Lo stabilimento lo offre.</param>
public sealed record BathhouseServiceDto(int IdService, string Name, string CategoryCode, string? IconUrl, bool IsSelected);

/// <summary>Tab «Servizi»: i servizi della pagina, in ordine, e la versione della selezione.</summary>
public sealed record BathhouseServicesDto(IReadOnlyList<BathhouseServiceDto> Services, string Version);

/// <summary>Una voce rimandata dalla tab «Servizi»: contano solo l'id e la spunta.</summary>
public sealed record BathhouseServiceSelection(int? IdService, bool? IsSelected);

/// <summary>Salvataggio della tab «Servizi»: i servizi non in lista restano come sono.</summary>
public sealed record SaveBathhouseServicesRequest(IReadOnlyList<BathhouseServiceSelection?>? Services);

public sealed record BathhousePhotoDto(Guid IdPhoto, string? Url);

/// <summary>Tab «Media»: la versione copre solo tour virtuale e posizione.</summary>
public sealed record BathhouseMediaDto(
	string? MainPhotoUrl, IReadOnlyList<BathhousePhotoDto> Photos, string? VirtualTourUrl, decimal? Latitude, decimal? Longitude,
	string? PriceListPdfUrl, string? PriceListPdfFileName, string? MenuPdfUrl, string? MenuPdfFileName, string Version);

/// <summary>Salvataggio della tab «Media»: tour virtuale e posizione sulla mappa.</summary>
public sealed record SaveBathhouseMediaRequest(string? VirtualTourUrl, decimal? Latitude, decimal? Longitude);

/// <summary>Nuovo ordine della galleria: tutti gli id delle foto, nell'ordine voluto.</summary>
public sealed record ReorderPhotosRequest(IReadOnlyList<Guid> Ids);

/// <summary>Form pubblico «Registra la tua struttura».</summary>
/// <param name="VerificationToken">Token del widget anti-robot.</param>
/// <param name="VerificationToken">Soluzione della sfida anti-robot (GET /api/security/human-challenge).</param>
/// <param name="Website">Campo trappola: nascosto nel form, una persona lo lascia vuoto.</param>
public sealed record RegisterPropertyRequest(
	string Name, string City, string ContactFullName, string Email, string PhoneCountryCode, string Phone, string? VerificationToken,
	string? Website = null);

public sealed record PropertyRegisteredDto(Guid Id);
