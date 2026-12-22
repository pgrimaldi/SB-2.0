namespace Module.Booking.Application.Dtos;

/// <summary>Colonne ordinabili e filtri delle tabelle Database e Cestino.</summary>
public static class ReservationTableFields
{
	public const string CustomerName = "customerName";
	public const string ReservationKind = "reservationKind";
	public const string DateFrom = "dateFrom";
	public const string DateTo = "dateTo";
	public const string AgreementName = "agreementName";
	public const string ReservationStatus = "reservationStatus";

	public static readonly string[] Sortable = [CustomerName, ReservationKind, DateFrom, DateTo, AgreementName, ReservationStatus];

	public const string DatetimeFrom = "datetimeFrom";
	public const string DatetimeTo = "datetimeTo";
	public const string BookingTypology = "bookingTypology";
	public const string AgreementBooking = "agreementBooking";
	public const string IdAffiliatedHotel = "idAffiliatedHotel";
	public const string PaymentStatus = "paymentStatus";

	public static readonly string[] Filters = [DatetimeFrom, DatetimeTo, BookingTypology, AgreementBooking, IdAffiliatedHotel, PaymentStatus];

	public const string Yes = "yes";
	public const string No = "no";
}

/// <summary>Colonne ordinabili e filtri della tabella della pagina Prenotazioni.</summary>
public static class BookingListFields
{
	public const string CustomerName = ReservationTableFields.CustomerName;
	public const string DateFrom = ReservationTableFields.DateFrom;
	public const string DateTo = ReservationTableFields.DateTo;
	public const string PaymentStatus = "paymentStatus";
	public const string SpotLabels = "spotLabels";
	public const string Total = "total";
	public const string BalanceDue = "balanceDue";

	public static readonly string[] Sortable = [CustomerName, DateFrom, DateTo, PaymentStatus, SpotLabels, Total, BalanceDue];

	/// <summary>Colonne che rivelano gli importi: ordinabili solo da chi li vede.</summary>
	public static readonly string[] Amounts = [Total, BalanceDue];

	public const string Expiring = "expiring";
	public const string Online = "online";
	public const string ReservationKind = ReservationTableFields.ReservationKind;
	/// <summary>«Prenotazioni stagionali»: <c>yes</c> o <c>no</c>.</summary>
	public const string SeasonalBooking = "seasonalBooking";
	/// <summary>«Gruppo»: id dei gruppi, alternativi.</summary>
	public const string IdGroup = "idGroup";
	/// <summary>«Prenotazioni con voucher»: <c>yes</c> o <c>no</c>, un codice di Sconti e voucher digitato nella prenotazione.</summary>
	public const string VoucherBooking = "voucherBooking";

	public static readonly string[] Filters =
	[
		ReservationTableFields.DatetimeFrom, ReservationTableFields.DatetimeTo, Expiring, Online, ReservationKind, ReservationTableFields.PaymentStatus,
		SeasonalBooking, ReservationTableFields.IdAffiliatedHotel, IdGroup, VoucherBooking,
	];
}

/// <summary>«In scadenza»: l'ultimo giorno cade fra domani e oggi più questi giorni.</summary>
public static class ExpiringFilters
{
	public static readonly IReadOnlyDictionary<string, int> Days = new Dictionary<string, int>
	{
		["next_day"] = 1, ["next_three_days"] = 3, ["next_seven_days"] = 7, ["next_fifteen_days"] = 15,
	};
}

/// <summary>«Online»: dal sito, dal gestionale, dal gestionale con un link di pagamento nato con la prenotazione.</summary>
public static class OnlineFilters
{
	public const string Yes = "yes";
	public const string No = "no";
	public const string PaymentLink = "payment_link";

	public static readonly string[] All = [Yes, No, PaymentLink];
}

/// <summary>«Tipologia prenotazioni»: con postazioni (spiaggia) o di soli servizi (cassa).</summary>
public static class ReservationKindFilters
{
	public const string Spot = "spot";
	public const string Service = "service";

	public static readonly string[] All = [Spot, Service];
}

/// <summary>Formati del file della pagina Prenotazioni: <c>pdf</c> è quello di «Stampa».</summary>
public static class BookingListExportFormats
{
	public const string Xlsx = "xlsx";
	public const string Csv = "csv";
	public const string Pdf = "pdf";

	public static readonly string[] All = [Xlsx, Csv, Pdf];

	/// <summary>Nome del file, seguito dal giorno e dall'estensione.</summary>
	public const string FileBaseName = "prenotazioni";
}

/// <summary>
/// Cliente della prenotazione: un contatto esistente (<paramref name="CustomerId"/>), oppure i dati di uno nuovo, oppure
/// l'utente generico (nessun contatto). Con il solo nome si crea sempre un contatto nuovo; con email o telefono si riusa
/// quello che coincide.
/// </summary>
public sealed record CustomerInput(Guid? CustomerId, string? FullName, string? Email, string? PhoneCountryCode, string? Phone, bool IsGeneric);

/// <param name="Type">percentage o amount.</param>
/// <param name="Label">Solo per l'incremento: etichetta libera, riga a sé sullo scontrino.</param>
public sealed record AdjustmentInput(string Type, decimal Value, string? Label);

/// <param name="Dates">Solo questi giorni; vuoto = tutto il soggiorno della postazione.</param>
public sealed record AdditionalInput(Guid PriceListId, short Quantity, IReadOnlyList<DateOnly>? Dates);

/// <summary>
/// Una postazione della prenotazione. Senza <paramref name="From"/>/<paramref name="To"/> valgono le date della
/// prenotazione; con date proprie la stessa prenotazione può passare da una postazione all'altra.
/// </summary>
/// <param name="AgreementPartnerId">Struttura convenzionata, con il suo listino o voucher.</param>
/// <param name="ManualPrice">Prezzo del pacchetto scritto a mano; cambiando le date si perde.</param>
/// <param name="Seats">Posti occupati, solo per le aree.</param>
public sealed record ReservationSpotInput(
	Guid SpotId, DateOnly? From, DateOnly? To, Guid? PriceListId, Guid? AgreementPartnerId, Guid? AgreementPriceListId, Guid? VoucherPriceListId,
	decimal? ManualPrice, short? Seats, IReadOnlyList<AdditionalInput>? Additionals);

/// <summary>Un servizio dell'ordine: bar, standard o orario.</summary>
/// <param name="Date">Giorno di utilizzo; senza, il primo giorno della prenotazione. Obbligatorio per i servizi orari.</param>
/// <param name="TimeSlotId">Servizi orari: la durata scelta (id delle durate del servizio in Catalog).</param>
/// <param name="StartTime">Servizi orari: l'ora di inizio.</param>
/// <param name="ManualPrice">Importo scritto a mano per la riga (prezzo × quantità); serve il permesso sui prezzi.</param>
/// <param name="SpotId">Servizio legato a una postazione della prenotazione.</param>
/// <param name="LineId">
/// La riga di servizio già salvata che questa riscrive (id di <c>services[]</c> nel dettaglio). Chi non può cambiare i prezzi
/// tiene un prezzo scritto a mano solo indicando la sua riga, con lo stesso servizio, variante, giorno, quantità e importo.
/// </param>
public sealed record ServiceInput(
	Guid ServiceId, short Quantity, string? Variant, DateOnly? Date, Guid? TimeSlotId, TimeOnly? StartTime, decimal? ManualPrice, Guid? SpotId,
	Guid? LineId = null);

/// <summary>Un tavolo: servizio tavoli, giorno, inizio della fascia, coperti.</summary>
/// <param name="TableSeats">Tavoli scelti a mano (posti di ciascuno); senza, si assegna il tavolo con i posti uguali o più vicini per eccesso.</param>
public sealed record TableInput(Guid TableServiceId, DateOnly Date, TimeOnly SlotStart, short Covers, IReadOnlyList<short>? TableSeats);

/// <summary>Creazione o modifica di una prenotazione dal gestionale: postazioni, servizi, tavoli.</summary>
/// <param name="DayPart">full_day (predefinito), morning, afternoon.</param>
/// <param name="PriceOverride">Prezzo applicato (totale) scritto a mano: vince su tutto e resta anche cambiando le date.</param>
/// <param name="ConfirmBlacklisted">Il gestore conferma di prenotare per un cliente in blacklist.</param>
/// <param name="Spots">Postazioni; vuoto = prenotazione di soli servizi o tavoli.</param>
/// <param name="ConfirmCapacity">Il gestore conferma di superare i limiti dei servizi o dei tavoli.</param>
public sealed record SaveReservationRequest(
	CustomerInput? Customer, DateOnly From, DateOnly To, string? DayPart, bool Seasonal, IReadOnlyList<ReservationSpotInput> Spots,
	string? DiscountCode, AdjustmentInput? ManualDiscount, AdjustmentInput? Surcharge, decimal? PriceOverride, string? Note,
	IReadOnlyList<string>? CustomerTags, IReadOnlyList<string>? Guests, bool ConfirmBlacklisted, IReadOnlyList<ServiceInput>? Services = null,
	IReadOnlyList<TableInput>? Tables = null, bool ConfirmCapacity = false);

/// <summary>Creazione: come la modifica, più la spunta «Pagato» (incasso del totale con il metodo scelto).</summary>
/// <param name="PaidWith">cash, credit_card, bank_transfer, other; null = non pagata.</param>
public sealed record CreateReservationRequest(SaveReservationRequest Reservation, string? PaidWith);

/// <summary>Spostamento di una postazione, anche solo per alcuni giorni (la riga si spezza).</summary>
public sealed record MoveReservationRequest(Guid LineId, Guid ToSpotId, DateOnly? From, DateOnly? To);

/// <param name="Mode">cash, credit_card, bank_transfer, other.</param>
/// <param name="ConfirmOverBalance">Il gestore conferma un incasso oltre il residuo.</param>
/// <summary>Incasso dal gestionale.</summary>
/// <param name="Mode">Metodo (cash, credit_card, bank_transfer, other); null = nessun metodo.</param>
/// <param name="Date">Giorno dell'incasso scelto dal gestore; null = oggi.</param>
/// <param name="Note">Nota libera del movimento.</param>
public sealed record RecordPaymentRequest(decimal Amount, string? Mode, bool IsDeposit, bool ConfirmOverBalance, DateOnly? Date = null, string? Note = null);

/// <param name="Mode">Metodo dell'incasso del residuo; null = nessun metodo.</param>
public sealed record MarkPaidRequest(string? Mode);

/// <summary>Riga delle tabelle Database e Cestino.</summary>
/// <param name="DateFrom">Primo giorno, a mezzanotte UTC; null senza date.</param>
/// <param name="AgreementName">Convenzione mostrata, anche se è stata eliminata; null senza convenzione.</param>
public sealed record ReservationRowDto(
	Guid IdBooking, string? CustomerName, string ReservationKind, DateTime? DateFrom, DateTime? DateTo, string? AgreementName,
	string ReservationStatus, bool IsTrashed);

/// <summary>Riga della tabella della pagina Prenotazioni.</summary>
/// <param name="CustomerName">Nome copiato nella prenotazione; null senza cliente o per chi non vede i clienti.</param>
/// <param name="DateFrom">Primo giorno, a mezzanotte UTC; null senza date.</param>
/// <param name="PaymentStatus">paid, partial, unpaid.</param>
/// <param name="SpotLabels">Postazioni delle righe vive in ordine di primo giorno, senza doppioni; vuoto senza postazioni.</param>
/// <param name="Total">Null per chi non vede gli importi.</param>
public sealed record BookingListRowDto(
	Guid IdBooking, string? CustomerName, DateTime? DateFrom, DateTime? DateTo, string PaymentStatus, IReadOnlyList<string> SpotLabels,
	decimal? Total, decimal? BalanceDue);

/// <summary>File della pagina Prenotazioni con ricerca, periodo e ordine della tabella, senza pagine.</summary>
/// <param name="Format"><c>xlsx</c> (predefinito), <c>csv</c> o <c>pdf</c>.</param>
public sealed record BookingListExportRequest(
	string? Search, IReadOnlyList<Shared.Dtos.TableFilter>? Filters, string? SortField, string? SortDirection, string? Format = null);

/// <summary>Eliminazione (nel cestino): una scelta sola per tutte. Con il rimborso l'annullo degli scontrini è obbligatorio.</summary>
/// <param name="DeletePayments">
/// Senza rimborso: eliminare anche gli incassi (spariscono da «Transazioni» e restano nel registro, nessun denaro si muove,
/// nemmeno per i pagamenti online). Con il rimborso non vale: incassi e rimborsi restano.
/// </param>
/// <param name="IsVoucher">
/// Al posto del rimborso un voucher, mandato per email al cliente: con <paramref name="VoucherPercentageValue"/> o con
/// <paramref name="IdVoucher"/>, uno solo dei due. Niente rimborso, niente annullo degli scontrini, niente incassi eliminati.
/// </param>
/// <param name="VoucherPercentageValue">
/// Voucher nuovo per le prenotazioni con un incasso: questa percentuale del prezzo, monouso, valido per tutto fino al 31
/// dicembre.
/// </param>
/// <param name="IdVoucher">Sconto esistente da dare come voucher (id di <c>discount-combobox</c>): resta com'è, al cliente arriva il codice.</param>
/// <param name="VoucherReservationIds">
/// Con <paramref name="IdVoucher"/>: le prenotazioni (fra <paramref name="Ids"/>) i cui clienti ricevono il codice, scelte dal
/// gestore; le altre vanno nel cestino senza voucher. Null = tutte quelle con un incasso.
/// </param>
/// <param name="VoucherEmails">Indirizzo del voucher per le prenotazioni il cui cliente non ha l'email (o per mandarlo altrove).</param>
/// <param name="RefundMode">
/// Con il rimborso: come il gestore restituisce la parte incassata senza metodo noto («incassi precedenti» del vecchio
/// gestionale): cash, credit_card, bank_transfer, other. Senza, quella parte resta da restituire a mano.
/// </param>
public sealed record DeleteReservationsRequest(
	IReadOnlyList<Guid> Ids, bool Refund, bool VoidReceipts, bool DeletePayments = false, bool IsVoucher = false, decimal? VoucherPercentageValue = null,
	Guid? IdVoucher = null, IReadOnlyList<Guid>? VoucherReservationIds = null, IReadOnlyList<VoucherEmailInput>? VoucherEmails = null,
	string? RefundMode = null);

public sealed record VoucherEmailInput(Guid ReservationId, string Email);

/// <summary>Voucher dato al posto del rimborso: il codice è anche nell'email al cliente.</summary>
/// <param name="VoucherId">Lo sconto: quello creato o quello esistente scelto.</param>
/// <param name="DiscountType"><c>fixed</c> per il voucher creato; per uno sconto esistente il suo tipo (<c>percentage</c> o <c>fixed</c>).</param>
/// <param name="Amount">Importo del voucher creato, o valore dello sconto esistente (percentuale o importo).</param>
/// <param name="ValidUntil">Ultimo giorno di validità; null per uno sconto esistente senza periodi.</param>
/// <param name="EmailSent">False se l'invio non è riuscito: il gestore comunica il codice al cliente.</param>
public sealed record DeletedReservationVoucherDto(
	Guid ReservationId, string BookingNumber, string Code, decimal Amount, DateOnly? ValidUntil, string Email, bool EmailSent, Guid VoucherId,
	string DiscountType);

public sealed record CleanupMoveRequest(IReadOnlyList<Guid> Ids, string Password);

public sealed record EntranceRequest(Guid LineId);

/// <summary>Riserva di più postazioni con le stesse date, oppure (<paramref name="Segments"/>) ognuna con il suo periodo.</summary>
public sealed record CreateHoldsRequest(IReadOnlyList<Guid>? SpotIds, DateOnly From, DateOnly To, string? DayPart, IReadOnlyList<HoldSegmentInput>? Segments = null);

/// <summary>Riga della prenotazione: una postazione per un tratto di date.</summary>
public sealed record ReservationLineDto(
	Guid Id, string LineNumber, Guid? SpotId, string? SpotLabel, string? SpotType, Guid? SectorId, string? SectorName, DateOnly From, DateOnly To,
	string DayPart, short Seats, bool IsArea, Guid? PriceListId, string? PackageName, decimal? ManualPrice, decimal? Amount,
	Guid? AgreementPartnerId, Guid? AgreementPriceListId, Guid? VoucherPriceListId, IReadOnlyList<ReservationAdditionalDto> Additionals,
	bool EnteredToday, IReadOnlyList<ReleasedDayDto> ReleasedDays);

/// <param name="Kind">bar, normal, hourly, automatic_price.</param>
public sealed record ReservationServiceDto(
	Guid Id, Guid? ServiceId, string Kind, string Name, string? Variant, short Quantity, DateOnly? Date, TimeOnly? SlotStart, TimeOnly? SlotEnd,
	Guid? TimeSlotId, decimal? Amount, Guid? SpotId);

public sealed record ReservationTableDto(
	Guid Id, Guid TableServiceId, string Name, DateOnly Date, TimeOnly SlotStart, TimeOnly SlotEnd, short Covers, IReadOnlyList<short> TableSeats,
	decimal? DepositDue);

public sealed record ReservationAdditionalDto(Guid? PriceListId, string Name, short Quantity, IReadOnlyList<DateOnly> Dates, decimal? Amount);

/// <param name="MarketingConsent">
/// Consenso alle comunicazioni marketing: <c>unknown</c>, <c>granted</c> o <c>withdrawn</c>; null se il cliente non è fra i
/// contatti marketing dello stabilimento o per chi non vede i contatti del cliente.
/// </param>
public sealed record ReservationCustomerDto(
	Guid Id, string? FullName, string? Email, string? PhoneCountryCode, string? Phone, bool IsBlacklisted, string? MarketingConsent);

/// <summary>Uno scontrino fiscale emesso per la prenotazione: elettronico (Fiskaly) o stampato sul registratore RT.</summary>
/// <param name="Amount">Null per chi non vede gli importi e quando il registratore non l'ha dato.</param>
/// <param name="IsCancelled">Annullato (o con l'annullo in corso); sempre false per quelli stampati, che il registratore non annulla.</param>
public sealed record ReservationReceiptDto(Guid Id, DateTime IssuedAt, decimal? Amount, bool IsCancelled);

/// <summary>Un ingresso segnato, con la postazione e il settore della sua riga (anche di una riga poi tolta o rifatta).</summary>
public sealed record ReservationEntranceDto(DateTime EnteredAt, string? SpotLabel, string? SectorName);

/// <summary>Uno spostamento fatto con «Sposta», con i nomi del momento.</summary>
/// <param name="From">Primo giorno spostato.</param>
/// <param name="To">Ultimo giorno spostato.</param>
public sealed record ReservationMoveDto(
	Guid Id, DateOnly From, DateOnly To, Guid FromSpotId, string? FromSpotLabel, string? FromSectorName, Guid ToSpotId, string? ToSpotLabel,
	string? ToSectorName, DateTime MovedAt);

/// <summary>Importi: assenti per chi non vede i prezzi (bagnino).</summary>
/// <param name="Total">Dovuto: prezzo (o <paramref name="PriceOverride"/>) più <paramref name="ExtrasTotal"/>.</param>
/// <param name="ExtrasTotal">Somma degli extra, già compresa in <paramref name="Total"/>.</param>
public sealed record ReservationAmountsDto(
	decimal Subtotal, decimal CodeDiscount, string? DiscountCode, AdjustmentInput? ManualDiscount, decimal ManualDiscountAmount,
	AdjustmentInput? Surcharge, decimal SurchargeAmount, decimal? PriceOverride, decimal Total, decimal Deposit, decimal Paid, decimal BalanceDue,
	decimal CreditAmount, string? PrevalentPaymentMode, bool IsMarkedPaid, decimal ExtrasTotal);

/// <param name="Status">pending, confirmed, cancelled.</param>
/// <param name="PaymentStatus">paid, partial, unpaid.</param>
/// <param name="Channel">customer (online) o manager (gestionale).</param>
/// <param name="Extras">Extra della prenotazione; vuoto per chi non vede gli importi.</param>
/// <param name="NoteUpdatedByName">
/// Chi ha cambiato le note per ultimo: nome dell'operatore (o la sua email, se non ha un nome); per un cliente che le ha
/// scritte online il nome della scheda cliente, solo a chi vede i clienti. Null senza autore o se l'account non c'è più.
/// </param>
/// <param name="UpdatedByName">
/// Chi ha modificato la prenotazione per ultimo: nome e cognome dell'account, altrimenti la sua email. Null senza utente o se
/// l'account non c'è più.
/// </param>
/// <param name="Receipts">Scontrini fiscali emessi, anche se poi annullati, dal più recente.</param>
/// <param name="Entrances">Ingressi segnati, anche delle righe tolte o rifatte, dal più recente.</param>
/// <param name="Moves">Spostamenti fatti con «Sposta», dal più vecchio.</param>
public sealed record ReservationDto(
	Guid Id, string BookingNumber, string ReservationCode, string Status, string? CancellationReason, string Channel, bool IsSeasonal,
	DateOnly? From, DateOnly? To, ReservationCustomerDto? Customer, string PaymentStatus, ReservationAmountsDto? Amounts, string? Note,
	DateTime? NoteUpdatedAt, Guid? NoteUpdatedBy, string? NoteUpdatedByName, IReadOnlyList<string> CustomerTags, IReadOnlyList<string> Guests,
	IReadOnlyList<ReservationLineDto> Lines, DateTime? CheckedInAt, DateTime? CheckedOutAt, bool IsTrashed, DateTime? TrashedAt,
	DateTime CreatedAt, Guid? CreatedBy, DateTime UpdatedAt, string? UpdatedByName, IReadOnlyList<string> Warnings, ReservationGroupDto? Group,
	bool IsRenewal, bool IsSplitPart, string Kind, IReadOnlyList<ReservationServiceDto> Services, IReadOnlyList<ReservationTableDto> Tables,
	uint Version, IReadOnlyList<ReservationExtraDto> Extras, IReadOnlyList<ReservationReceiptDto> Receipts,
	IReadOnlyList<ReservationEntranceDto> Entrances, IReadOnlyList<ReservationMoveDto> Moves);

/// <summary>Una prenotazione negli elenchi (pagina Prenotazioni, Database, Cestino).</summary>
public sealed record ReservationSummaryDto(
	Guid Id, string BookingNumber, string Status, string Channel, bool IsSeasonal, DateOnly? From, DateOnly? To, Guid? CustomerId,
	string? CustomerName, IReadOnlyList<string> SpotLabels, Guid? AgreementPartnerId, string PaymentStatus, decimal? Total, decimal? BalanceDue,
	bool IsCheckedIn, bool IsTrashed, DateTime? TrashedAt, DateTime CreatedAt);

/// <summary>Esito di un'eliminazione: incassi rimborsati in cassa e quelli online da rimborsare a mano.</summary>
/// <param name="ReceiptsVoided">Scontrini annullati.</param>
/// <param name="ReceiptsVoidPending">Prenotazioni i cui scontrini restano da annullare (servizio non attivo o non raggiungibile).</param>
/// <param name="Vouchers">Voucher dati al posto del rimborso.</param>
/// <param name="RefundPendingManual">«Incassi precedenti» senza <c>refundMode</c>: da restituire e registrare a mano.</param>
public sealed record DeleteResultDto(
	IReadOnlyList<Guid> Succeeded, IReadOnlyList<Shared.Dtos.BulkFailure> Failed, decimal Refunded, decimal RefundPendingOnline,
	int ReceiptsVoided, int ReceiptsVoidPending, IReadOnlyList<DeletedReservationVoucherDto> Vouchers, decimal RefundPendingManual = 0);

/// <summary>
/// Una riga di prenotazione o una riserva che occupa una postazione in almeno un giorno della mappa (un giorno o un
/// intervallo): una voce sola anche se occupa più giorni.
/// </summary>
/// <param name="From">Primo giorno della postazione nella prenotazione (della riga, non dell'intero soggiorno) o nella riserva; anche prima del primo giorno chiesto.</param>
/// <param name="To">Ultimo giorno della postazione nella prenotazione o nella riserva; anche dopo l'ultimo giorno chiesto.</param>
/// <param name="Kind">reservation o hold.</param>
/// <param name="Channel">customer (online) o manager (gestionale); null per le riserve.</param>
/// <param name="IsFirstDay">Il primo giorno della postazione (<paramref name="From"/>) è fra i giorni chiesti.</param>
/// <param name="IsLastDay">L'ultimo giorno della postazione (<paramref name="To"/>) è fra i giorni chiesti.</param>
/// <param name="EnteredToday">
/// Ingresso segnalato sulla riga in almeno uno dei giorni chiesti: con un giorno solo, in quel giorno.
/// </param>
public sealed record MapOccupantDto(
	Guid SpotId, string DayPart, DateOnly From, DateOnly To, string Kind, Guid? ReservationId, Guid? LineId, Guid? HoldId, string? BookingNumber,
	string? CustomerName, string? PaymentStatus, decimal? BalanceDue, bool IsSeasonal, string? Channel, bool IsFirstDay, bool IsLastDay,
	bool IsCheckedIn, bool IsCheckedOut, bool EnteredToday, short Seats, bool HasNote);

/// <summary>Una postazione senza prenotazioni nei giorni chiesti, con il primo giorno in cui sarà occupata dopo.</summary>
/// <param name="NextOccupiedDate">
/// Primo giorno dopo l'ultimo giorno chiesto in cui una prenotazione occupa la postazione (le riserve non contano); null
/// se non ce n'è.
/// </param>
public sealed record MapFreeSpotDto(Guid SpotId, DateOnly? NextOccupiedDate);

/// <summary>La mappa di un giorno (<paramref name="Date"/> = <paramref name="To"/>) o di un intervallo di giorni.</summary>
/// <param name="To">Ultimo giorno chiesto: uguale a <paramref name="Date"/> per un giorno solo.</param>
/// <param name="Released">Giorni ceduti (assenze e sharing) dei giorni chiesti: la postazione quel giorno è libera.</param>
/// <param name="FreeSpots">
/// Postazioni prenotabili visibili all'utente, non aree, senza nessuna riga di prenotazione in <paramref name="Occupants"/>
/// (una postazione con la sola riserva è libera).
/// </param>
public sealed record MapDayDto(
	DateOnly Date, DateOnly To, IReadOnlyList<MapOccupantDto> Occupants, IReadOnlyList<MapReleasedDto> Released,
	IReadOnlyList<MapFreeSpotDto> FreeSpots);

/// <summary>
/// Il dettaglio breve di una prenotazione per il pannello della mappa: gli stessi valori del dettaglio completo
/// (<see cref="ReservationDto"/>), solo i campi che il pannello mostra, più il nome della convenzione di ogni riga.
/// </summary>
/// <param name="Amounts">Null per chi non vede gli importi.</param>
public sealed record MapReservationDto(
	Guid Id, MapReservationCustomerDto? Customer, string PaymentStatus, MapReservationAmountsDto? Amounts, string? Note, DateTime? NoteUpdatedAt,
	string? NoteUpdatedByName, IReadOnlyList<string> CustomerTags, IReadOnlyList<MapReservationLineDto> Lines,
	IReadOnlyList<MapReservationServiceDto> Services, ReservationGroupDto? Group);

/// <param name="FullName">Null per chi non vede i clienti.</param>
public sealed record MapReservationCustomerDto(Guid Id, string? FullName);

public sealed record MapReservationAmountsDto(decimal Total, decimal Deposit, decimal BalanceDue);

/// <summary>Una riga della prenotazione, anche di altre postazioni o di altri giorni.</summary>
/// <param name="AgreementPartnerName">Nome della convenzione, anche se è stata eliminata; null senza convenzione.</param>
public sealed record MapReservationLineDto(
	Guid Id, Guid? SpotId, string? SpotLabel, string? SectorName, DateOnly From, DateOnly To, string? PackageName, decimal? Amount,
	Guid? AgreementPartnerId, string? AgreementPartnerName, IReadOnlyList<MapReservationAdditionalDto> Additionals);

public sealed record MapReservationAdditionalDto(string Name, short Quantity, decimal? Amount);

/// <param name="Kind">bar, normal, hourly, automatic_price.</param>
public sealed record MapReservationServiceDto(
	Guid Id, string Kind, string Name, short Quantity, DateOnly? Date, TimeOnly? SlotStart, TimeOnly? SlotEnd, decimal? Amount);

public sealed record PlannerLineDto(
	Guid LineId, Guid ReservationId, Guid? SpotId, DateOnly From, DateOnly To, string DayPart, string BookingNumber, string? CustomerName,
	string Status, string PaymentStatus, bool IsSeasonal, short Seats);

public sealed record PlannerHoldDto(Guid HoldId, Guid SpotId, DateOnly From, DateOnly To, string DayPart);

public sealed record PlannerDto(DateOnly From, DateOnly To, IReadOnlyList<PlannerLineDto> Lines, IReadOnlyList<PlannerHoldDto> Holds);

/// <summary>Disponibilità di una postazione nell'intervallo richiesto.</summary>
/// <param name="Status"><c>free</c>, <c>held</c> (solo riserve) o <c>occupied</c>.</param>
/// <param name="BusyDays">Giorni occupati (da prenotazioni o riserve); vuoto se libera.</param>
public sealed record SpotAvailabilityDto(Guid SpotId, string Status, IReadOnlyList<DateOnly> BusyDays);

public sealed record HoldDto(Guid Id, Guid SpotId, string? SpotLabel, DateOnly From, DateOnly To, string DayPart, DateTime CreatedAt, Guid? CreatedBy);

/// <summary>Un limite di un servizio o di un tavolo superato, da mostrare al gestore (che può confermare).</summary>
/// <param name="Limit">Il limite (per <c>interval</c> i minuti da attendere; <c>Requested</c> = minuti passati dall'ultimo ordine).</param>
/// <param name="Rule">not_available, outside_hours, slot_not_aligned, max_per_day, max_per_hour, max_per_slot, min_items, max_items, interval,
/// table_slot, table_seats, max_bookings_per_slot, no_table, seats_full.</param>
public sealed record CapacityViolation(Guid ServiceId, string Name, DateOnly Date, string Rule, int? Limit, int? Requested);
