using BuildingBlocks.Application.Validation;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Contracts.Errors;
using Shared.Contracts.Events;
using Shared.Contracts.Payment;
using Shared.Security;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Incassi delle prenotazioni: registrare, modificare, eliminare e rimborsare, e pubblicarne i totali per Booking.
/// I movimenti non si cancellano mai: eliminare un movimento scrive il suo storno, modificarlo scrive lo storno e la
/// nuova versione. Movimenti eliminati, sostituiti e storni non compaiono negli elenchi, solo nel registro.
/// </summary>
public sealed class ReservationPayments : IReservationPayments
{
	private readonly ILedgerRepository _ledger;
	private readonly PaymentScope _scope;
	private readonly IIntegrationEventPublisher _events;
	private readonly PaymentAudit _audit;
	private readonly IReservationVisibility _visibility;
	private readonly UpdateEntryValidator _updateValidator;
	private readonly RefundEntryValidator _refundValidator;
	private readonly OnlineRefunds _onlineRefunds;
	private readonly OnlineSupport _online;
	private readonly IWalletRepository _wallets;

	public ReservationPayments(
		ILedgerRepository ledger, PaymentScope scope, IIntegrationEventPublisher events, PaymentAudit audit, IReservationVisibility visibility,
		UpdateEntryValidator updateValidator, RefundEntryValidator refundValidator, OnlineRefunds onlineRefunds, OnlineSupport online, IWalletRepository wallets)
	{
		_refundValidator = refundValidator;
		_onlineRefunds = onlineRefunds;
		_online = online;
		_wallets = wallets;
		_ledger = ledger;
		_scope = scope;
		_events = events;
		_audit = audit;
		_visibility = visibility;
		_updateValidator = updateValidator;
	}

	public async Task<Guid> RecordAsync(ReservationPaymentInput input, CancellationToken ct = default)
	{
		if (input.Amount <= 0 || decimal.Round(input.Amount, 2) != input.Amount)
			throw DomainException.Unprocessable(PaymentErrors.InvalidAmount);
		PaymentMode? mode = null;
		if (input.Mode is not null)
			mode = Codes.TryParse<PaymentMode>(input.Mode, out var m) ? m : throw DomainException.Unprocessable(PaymentErrors.InvalidMode);

		var entry = LedgerEntry.ManualIncome(
			input.PropertyId, input.ReservationId, input.Amount, mode, input.IsDeposit, input.CustomerId, _scope.UserId,
			_scope.OccurredAt(input.Date), input.StayFrom, input.StayTo, LabelsOf(input.Labels), Trimmed(input.Note));
		_ledger.Add(entry);
		await _ledger.SaveChangesAsync(ct);
		await AuditAsync(AuditActionCodes.Payment.PaymentRecorded, input.PropertyId, entry.PublicId,
			new Dictionary<string, object?>
			{
				["reservationId"] = input.ReservationId, ["amount"] = input.Amount, ["mode"] = input.Mode, ["deposit"] = input.IsDeposit,
				["occurredAt"] = entry.OccurredAt, ["note"] = entry.Note,
			},
			input.Labels, ct);
		// incassato in spiaggia: il link di pagamento ancora aperto non si deve più pagare
		await _online.CancelLinksAsync(input.PropertyId, input.ReservationId, _scope.UtcNow, ct);
		await PublishAsync(input.PropertyId, input.ReservationId, ct);
		return entry.PublicId;
	}

	/// <summary>
	/// Elimina un movimento: lo storno lo annulla e tutti e due spariscono dagli elenchi. Un movimento modificato si elimina
	/// nella sua versione in vigore. Due eliminazioni contemporanee dello stesso movimento si fermano sull'indice unico
	/// dello storno.
	/// </summary>
	public async Task VoidAsync(Guid propertyId, Guid entryId, ReservationAuditLabels? labels, CancellationToken ct = default)
	{
		var entry = await _ledger.FindAsync(propertyId, entryId, ct) ?? throw DomainException.NotFound(PaymentErrors.EntryNotFound);
		entry = await _ledger.CurrentVersionAsync(entry, ct);
		await EnsureVoidableAsync(entry, ct);
		var reversal = LedgerEntry.ReversalOf(entry, _scope.UserId, _scope.UtcNow);
		_ledger.Add(reversal);
		if (!await _ledger.TrySaveChangesAsync(ct))
			throw DomainException.Conflict(PaymentErrors.EntryAlreadyVoided);
		await AuditAsync(AuditActionCodes.Payment.PaymentVoided, propertyId, entry.PublicId, VoidMetadata(entry, reversal), labels ?? LabelsFor(entry), ct);
		await PublishAsync(propertyId, entry.ReservationPublicId!.Value, ct);
	}

	/// <summary>
	/// Elimina più movimenti, tutti o nessuno: se uno non si può eliminare non cambia niente e tornano gli errori di
	/// quelli che non vanno.
	/// </summary>
	public async Task<Shared.Dtos.BulkResult> VoidManyAsync(IReadOnlyList<Guid> ids, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		var distinct = ids.Distinct().ToList();
		var found = (await _ledger.FindManyAsync(propertyId, distinct, ct)).ToDictionary(e => e.PublicId);
		var failed = new List<Shared.Dtos.BulkFailure>();
		var targets = new List<LedgerEntry>();
		foreach (var id in distinct)
		{
			if (!found.TryGetValue(id, out var entry) || !await IsVisibleToUserAsync(entry, ct))
			{
				failed.Add(new Shared.Dtos.BulkFailure(id, PaymentErrors.EntryNotFound));
				continue;
			}
			var current = await _ledger.CurrentVersionAsync(entry, ct);
			var error = await VoidErrorAsync(current, ct);
			if (error is not null)
				failed.Add(new Shared.Dtos.BulkFailure(id, error));
			else
				targets.Add(current);
		}
		if (failed.Count > 0)
			return new Shared.Dtos.BulkResult([], failed);

		var reversals = targets.Select(e => (Entry: e, Reversal: LedgerEntry.ReversalOf(e, _scope.UserId, _scope.UtcNow))).ToList();
		foreach (var (_, reversal) in reversals)
			_ledger.Add(reversal);
		if (!await _ledger.TrySaveChangesAsync(ct))
			return new Shared.Dtos.BulkResult([], distinct.Select(id => new Shared.Dtos.BulkFailure(id, PaymentErrors.EntryAlreadyVoided)).ToList());
		foreach (var (entry, reversal) in reversals)
			await AuditAsync(AuditActionCodes.Payment.PaymentVoided, propertyId, entry.PublicId, VoidMetadata(entry, reversal), LabelsFor(entry), ct);
		foreach (var reservationId in targets.Select(e => e.ReservationPublicId!.Value).Distinct())
			await PublishAsync(propertyId, reservationId, ct);
		return new Shared.Dtos.BulkResult(distinct, []);
	}

	/// <summary>
	/// Modifica di un movimento (importo, metodo, giorno, nota): storno della versione in vigore e nuova versione, nella
	/// stessa operazione. Il metodo dei pagamenti online non cambia.
	/// </summary>
	public async Task<LedgerEntryDto> UpdateAsync(Guid entryId, UpdateEntryRequest request, CancellationToken ct = default)
	{
		_updateValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		var entry = await _ledger.FindAsync(propertyId, entryId, ct);
		if (entry is null || !await IsVisibleToUserAsync(entry, ct))
			throw DomainException.NotFound(PaymentErrors.EntryNotFound);
		entry = await _ledger.CurrentVersionAsync(entry, ct);
		await EnsureVoidableAsync(entry, ct);

		PaymentMode? mode = request.Mode is null ? null : Codes.TryParse<PaymentMode>(request.Mode, out var m) ? m : null;
		if (PaymentRules.IsOnline(entry.Source))
			mode = entry.PaymentMode;
		var occurredAt = DateOnly.FromDateTime(Shared.Localization.ItalianTime.FromUtc(entry.OccurredAt)) == request.Date
			? entry.OccurredAt
			: _scope.OccurredAt(request.Date);
		var replacement = LedgerEntry.ReplacementOf(entry, request.Amount, mode, occurredAt, Trimmed(request.Note), _scope.UserId);
		_ledger.Add(LedgerEntry.ReversalOf(entry, _scope.UserId, _scope.UtcNow));
		_ledger.Add(replacement);
		if (!await _ledger.TrySaveChangesAsync(ct))
			throw DomainException.Conflict(PaymentErrors.EntryAlreadyVoided);

		await AuditAsync(AuditActionCodes.Payment.PaymentUpdated, propertyId, replacement.PublicId, new Dictionary<string, object?>
		{
			["reservationId"] = entry.ReservationPublicId, ["previousEntryId"] = entry.PublicId,
			["previousAmount"] = entry.SignedAmount, ["amount"] = replacement.SignedAmount,
			["previousMode"] = entry.PaymentMode is { } pm ? Codes.Of(pm) : null, ["mode"] = mode is { } nm ? Codes.Of(nm) : null,
			["previousOccurredAt"] = entry.OccurredAt, ["occurredAt"] = replacement.OccurredAt,
			["previousNote"] = entry.Note, ["note"] = replacement.Note,
		}, LabelsFor(entry), ct);
		await PublishAsync(propertyId, entry.ReservationPublicId!.Value, ct);
		return LedgerEntryDto.FromEntity(replacement);
	}

	public async Task<int> DeleteAllAsync(Guid propertyId, Guid reservationId, ReservationAuditLabels? labels, CancellationToken ct = default)
	{
		var entries = await _ledger.ListByReservationAsync(propertyId, reservationId, ct);
		var hidden = HiddenIds(entries);
		var now = _scope.UtcNow;
		var deleted = entries
			.Where(e => !hidden.Contains(e.Id) && !e.IsReversal && e.Source != LedgerSource.ReservationSplit)
			.ToList();
		if (deleted.Count == 0)
			return 0;
		foreach (var entry in deleted)
			_ledger.Add(LedgerEntry.ReversalOf(entry, _scope.UserId, now));
		if (!await _ledger.TrySaveChangesAsync(ct))
			return 0;
		await AuditAsync(AuditActionCodes.Payment.PaymentsDeletedWithReservation, propertyId, null, new Dictionary<string, object?>
		{
			["reservationId"] = reservationId, ["entries"] = deleted.Select(e => e.PublicId).ToList(), ["amount"] = deleted.Sum(e => e.SignedAmount),
			["online"] = deleted.Where(e => PaymentRules.IsOnline(e.Source)).Sum(e => e.SignedAmount),
		}, labels, ct);
		await PublishAsync(propertyId, reservationId, ct);
		return deleted.Count;
	}

	public async Task<ReservationRefundResult> RefundAllAsync(
		Guid propertyId, Guid reservationId, ReservationAuditLabels? labels, CancellationToken ct = default, string? unknownMethodRefundMode = null)
	{
		PaymentMode? mode = null;
		if (unknownMethodRefundMode is { } code)
			mode = PaymentModeCodes.Manual.Contains(code) && Codes.TryParse<PaymentMode>(code, out var parsed)
				? parsed
				: throw DomainException.Unprocessable(PaymentErrors.InvalidMode);
		return await RefundCoreAsync(propertyId, reservationId, null, labels, ct, mode);
	}

	public Task<ReservationRefundResult> RefundAsync(Guid propertyId, Guid reservationId, decimal amount, ReservationAuditLabels? labels, CancellationToken ct = default)
		=> amount <= 0 ? Task.FromResult(new ReservationRefundResult(0, 0)) : RefundCoreAsync(propertyId, reservationId, amount, labels, ct);

	/// <summary>
	/// Rimborso dell'incassato di una prenotazione, al massimo <paramref name="amount"/> (null = tutto):
	/// <list type="bullet">
	/// <item>prima i pagamenti online, rimborsati sulla carta (quelli senza pagamento Stripe restano da restituire a mano);</item>
	/// <item>la tessera prepagata usata dal sito torna sempre tutta, senza trattenuta;</item>
	/// <item>poi gli altri metodi, un'uscita per metodo;</item>
	/// <item>
	/// la parte senza metodo noto («incassi precedenti») esce con il metodo scelto dal gestore; senza, non si registra e il
	/// gestore riceve l'avviso di restituirla a mano.
	/// </item>
	/// </list>
	/// </summary>
	private async Task<ReservationRefundResult> RefundCoreAsync(
		Guid propertyId, Guid reservationId, decimal? amount, ReservationAuditLabels? labels, CancellationToken ct,
		PaymentMode? unknownMethodMode = null)
	{
		var entries = await _ledger.ListByReservationAsync(propertyId, reservationId, ct);
		var now = _scope.UtcNow;
		decimal refunded = 0, pendingOnline = 0, pendingManual = 0;
		var left = amount ?? decimal.MaxValue;

		// pagamenti online: partono subito sulla carta, ognuno salvato con il suo rimborso
		var online = entries.Where(e => PaymentRules.IsOnline(e.Source)).Sum(e => e.SignedAmount);
		var onlineShare = Math.Min(left, online);
		if (onlineShare > 0)
		{
			var (card, manual) = await _onlineRefunds.RefundReservationAsync(propertyId, reservationId, onlineShare, RefundReason.BookingCanceled, _scope.UserId, ct);
			refunded += card;
			pendingOnline += manual;
			left -= onlineShare;
			entries = await _ledger.ListByReservationAsync(propertyId, reservationId, ct);
		}

		// tessera prepagata usata dal sito: il credito torna sulla tessera, tutto
		var walletEntries = entries.Where(IsWalletPayment).ToList();
		var walletBalance = walletEntries.Sum(e => e.SignedAmount);
		var customerId = entries.Select(e => e.CustomerPublicId).FirstOrDefault(c => c is not null);
		await using var transaction = walletBalance > 0 ? await _wallets.BeginTransactionAsync(ct) : null;
		if (walletBalance > 0 && walletEntries.Select(e => e.CustomerPublicId).FirstOrDefault(c => c is not null) is { } holder
			&& await _wallets.FindByCustomerForUpdateAsync(propertyId, holder, ct) is { } wallet)
		{
			var entry = LedgerEntry.RefundOf(propertyId, reservationId, walletBalance, PaymentMode.PrepaidCard, LedgerSource.Wallet, holder, _scope.UserId, now,
				RefundKey(reservationId, entries, PaymentMode.PrepaidCard), LabelsOf(labels));
			_wallets.AddMovement(wallet.Credit(walletBalance, WalletMovementSource.Reversal, _scope.UserId, now).WithLedgerEntry(entry.PublicId));
			_ledger.Add(entry);
			refunded += walletBalance;
			if (amount is not null)
				left = Math.Max(0, left - walletBalance);
		}

		foreach (var group in entries.Where(e => !PaymentRules.IsOnline(e.Source) && !IsWalletPayment(e)).GroupBy(e => e.PaymentMode))
		{
			if (left <= 0)
				break;
			var share = Math.Min(left, group.Sum(e => e.SignedAmount));
			if (share <= 0)
				continue;
			left -= share;
			var mode = group.Key ?? unknownMethodMode;
			if (mode is null)
			{
				pendingManual += share;
				continue;
			}
			_ledger.Add(LedgerEntry.RefundOf(propertyId, reservationId, share, mode, LedgerSource.Manual, customerId, _scope.UserId, now,
				RefundKey(reservationId, entries, mode), LabelsOf(labels)));
			refunded += share;
		}

		if (pendingManual > 0)
			await _events.PublishAsync(new PaymentActivity(Guid.CreateVersion7(), now, propertyId, PaymentActivityKinds.RefundManualRequired,
				reservationId, ManagerRoles, new Dictionary<string, object?>
				{
					["amount"] = pendingManual, ["bookingNumber"] = labels?.BookingNumber, ["customerName"] = labels?.CustomerName,
				}), ct);

		if (refunded > 0 || pendingOnline > 0)
		{
			if (!await _ledger.TrySaveChangesAsync(ct))
				return new ReservationRefundResult(0, 0);
			if (transaction is not null)
				await _wallets.CommitAsync(ct);
			await AuditAsync(AuditActionCodes.Payment.PaymentsRefunded, propertyId, null, new Dictionary<string, object?>
			{
				["reservationId"] = reservationId, ["amount"] = refunded, ["pendingOnline"] = pendingOnline, ["requested"] = amount,
			}, labels, ct);
			await PublishAsync(propertyId, reservationId, ct);
		}
		return new ReservationRefundResult(refunded, pendingOnline, pendingManual);
	}

	private static readonly string[] ManagerRoles = [RoleCodes.SuperAdmin, RoleCodes.Admin, RoleCodes.Manager];

	private static bool IsWalletPayment(LedgerEntry e) => e.Source == LedgerSource.Wallet && e.PaymentMode == PaymentMode.PrepaidCard;

	/// <summary>
	/// «Rimborsa» da «Transazioni» su un incasso della prenotazione. Pagamento online: parte sulla carta, al massimo la parte
	/// dello stabilimento ancora da rimborsare (la commissione non si vede e non torna); se il rimborso sulla carta non è
	/// riuscito, il gestore registra la restituzione fatta a mano scegliendo il metodo. Gli altri incassi: un'uscita con lo
	/// stesso metodo.
	/// </summary>
	public async Task<RefundResultDto> RefundEntryAsync(Guid entryId, RefundEntryRequest request, CancellationToken ct = default)
	{
		_refundValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		var entry = await _ledger.FindAsync(propertyId, entryId, ct);
		if (entry is null || !await IsVisibleToUserAsync(entry, ct))
			throw DomainException.NotFound(PaymentErrors.EntryNotFound);
		entry = await _ledger.CurrentVersionAsync(entry, ct);
		if (entry.Direction != LedgerDirection.In || entry.IsReversal || entry.ReservationPublicId is not { } reservationId
			|| entry.EntryType is not (LedgerEntryType.Payment or LedgerEntryType.Deposit) || await _ledger.FindReversalAsync(entry.Id, ct) is not null)
			throw DomainException.Conflict(PaymentErrors.EntryNotRefundable);

		var entries = await _ledger.ListByReservationAsync(propertyId, reservationId, ct);
		var charge = PaymentRules.IsOnline(entry.Source) && entry.SourceRefId is { } chargeId ? await _onlineRefunds.FindChargeAsync(chargeId, ct) : null;
		// già rimborsato di questo incasso: le uscite collegate allo stesso pagamento (online) o con la sua chiave (gli altri)
		var alreadyRefunded = entries.Where(e => e.EntryType == LedgerEntryType.Refund && !e.IsReversal
				&& (charge is not null ? e.SourceRefId == charge.Id : e.IdempotencyKey != null && e.IdempotencyKey.StartsWith($"refund-entry:{entry.PublicId:N}:")))
			.Sum(e => -e.SignedAmount);
		var available = Math.Max(0, entry.SignedAmount - alreadyRefunded);
		if (charge is not null && request.Mode is null)
			available = Math.Min(available, charge.RefundableAmount);
		var amount = request.Amount ?? available;
		if (available <= 0)
			throw DomainException.Conflict(PaymentErrors.EntryNotRefundable);
		if (amount > available)
			throw DomainException.Unprocessable(PaymentErrors.RefundOverAvailable, new Dictionary<string, object?> { ["available"] = available });

		if (charge is not null && request.Mode is null)
		{
			var refund = await _onlineRefunds.RefundAsync(charge, amount, false, RefundReason.RequestedByCustomer, _scope.UserId, ct, reservationId,
					LabelsOf(LabelsFor(entry)))
				?? throw DomainException.Conflict(PaymentErrors.EntryNotRefundable);
			await PublishAsync(propertyId, reservationId, ct);
			if (refund.Status == RefundStatus.Failed)
				throw DomainException.Unprocessable(PaymentErrors.CardDeclined, new Dictionary<string, object?> { ["reason"] = refund.FailureReason });
			return new RefundResultDto(entry.PublicId, amount, "pending");
		}

		PaymentMode? mode = entry.PaymentMode;
		if (request.Mode is { } code)
			mode = Codes.TryParse<PaymentMode>(code, out var parsed) ? parsed : throw DomainException.Unprocessable(PaymentErrors.InvalidMode);
		if (mode is null)
			throw DomainException.Unprocessable(PaymentErrors.RefundModeRequired);
		var refundEntry = LedgerEntry.RefundOf(propertyId, reservationId, amount, mode, PaymentRules.IsOnline(entry.Source) ? LedgerSource.Manual : entry.Source,
			entry.CustomerPublicId, _scope.UserId, _scope.UtcNow, $"refund-entry:{entry.PublicId:N}:{entries.Max(e => e.Id)}", LabelsOf(LabelsFor(entry)),
			charge?.Id);
		_ledger.Add(refundEntry);
		if (!await _ledger.TrySaveChangesAsync(ct))
			throw DomainException.Conflict(PaymentErrors.EntryAlreadyVoided);
		await AuditAsync(AuditActionCodes.Payment.EntryRefunded, propertyId, entry.PublicId, new Dictionary<string, object?>
		{
			["reservationId"] = reservationId, ["amount"] = amount, ["mode"] = mode is { } rm ? Codes.Of(rm) : null, ["note"] = Trimmed(request.Note),
			["manualForOnline"] = charge is not null,
		}, LabelsFor(entry), ct);
		await PublishAsync(propertyId, reservationId, ct);
		return new RefundResultDto(entry.PublicId, amount, "recorded");
	}

	public async Task TransferAsync(Guid propertyId, Guid fromReservationId, Guid toReservationId, decimal amount,
		ReservationAuditLabels? fromLabels, ReservationAuditLabels? toLabels, CancellationToken ct = default)
	{
		if (amount <= 0)
			return;
		var groups = (await _ledger.ListByReservationAsync(propertyId, fromReservationId, ct))
			.GroupBy(e => (e.PaymentMode, Deposit: e.EntryType == LedgerEntryType.Deposit))
			.Select(g => (g.Key, Balance: g.Sum(e => e.SignedAmount), Customer: g.Select(e => e.CustomerPublicId).FirstOrDefault(c => c is not null)))
			.Where(g => g.Balance > 0)
			.OrderBy(g => g.Balance)
			.ToList();
		var available = groups.Sum(g => g.Balance);
		if (amount > available)
			throw DomainException.Unprocessable(PaymentErrors.InvalidAmount, new Dictionary<string, object?> { ["available"] = available });

		var now = _scope.UtcNow;
		var left = amount;
		for (var i = 0; i < groups.Count; i++)
		{
			var g = groups[i];
			// in proporzione al saldo di ciascun gruppo; il resto dell'arrotondamento sull'ultimo
			var share = i == groups.Count - 1 ? left : Math.Min(g.Balance, decimal.Round(amount * g.Balance / available, 2, MidpointRounding.AwayFromZero));
			if (share <= 0)
				continue;
			_ledger.Add(LedgerEntry.SplitTransfer(propertyId, fromReservationId, share, g.Key.PaymentMode, g.Key.Deposit, LedgerDirection.Out, g.Customer,
				_scope.UserId, now, LabelsOf(fromLabels)));
			_ledger.Add(LedgerEntry.SplitTransfer(propertyId, toReservationId, share, g.Key.PaymentMode, g.Key.Deposit, LedgerDirection.In, g.Customer,
				_scope.UserId, now, LabelsOf(toLabels)));
			left -= share;
		}
		await _ledger.SaveChangesAsync(ct);
		await AuditAsync(AuditActionCodes.Payment.PaymentsTransferred, propertyId, null,
			new Dictionary<string, object?>
			{
				["fromReservationId"] = fromReservationId, ["fromBookingNumber"] = fromLabels?.BookingNumber,
				["toReservationId"] = toReservationId, ["amount"] = amount,
			}, toLabels, ct);
		await PublishAsync(propertyId, fromReservationId, ct);
		await PublishAsync(propertyId, toReservationId, ct);
	}

	public async Task<ReservationPaymentTotals> GetTotalsAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
		=> Totals(reservationId, await _ledger.ListByReservationAsync(propertyId, reservationId, ct));

	/// <summary>
	/// Movimenti di una prenotazione per chi li consulta dal gestionale, senza quelli eliminati o sostituiti. Chi ha le
	/// postazioni limitate vede solo le prenotazioni delle sue postazioni (lo decide Booking): per le altre la prenotazione
	/// è come se non ci fosse. L'utente «user1» non vede i movimenti senza metodo.
	/// </summary>
	public async Task<IReadOnlyList<LedgerEntryDto>> ListVisibleAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (!await _visibility.CanSeeAsync(propertyId, reservationId, ct))
			throw DomainException.NotFound(PaymentErrors.ReservationNotFound);
		var entries = await _ledger.ListByReservationAsync(propertyId, reservationId, ct);
		var hidden = HiddenIds(entries);
		return entries
			.Where(e => !hidden.Contains(e.Id) && !e.IsReversal && (!_scope.OnlyWithMode || e.PaymentMode is not null))
			.Select(LedgerEntryDto.FromEntity)
			.ToList();
	}

	/// <summary>Movimenti nascosti dagli elenchi: quelli annullati da uno storno (eliminati o sostituiti).</summary>
	internal static HashSet<long> HiddenIds(IEnumerable<LedgerEntry> entries)
		=> entries.Where(e => e.ReversedEntryId is not null).Select(e => e.ReversedEntryId!.Value).ToHashSet();

	private async Task<bool> IsVisibleToUserAsync(LedgerEntry entry, CancellationToken ct)
	{
		if (_scope.OnlyWithMode && entry.PaymentMode is null)
			return false;
		if (_scope.OnlyToday && DateOnly.FromDateTime(Shared.Localization.ItalianTime.FromUtc(entry.OccurredAt)) != _scope.Today)
			return false;
		return entry.ReservationPublicId is not { } reservationId || await _visibility.CanSeeAsync(entry.PropertyId, reservationId, ct);
	}

	private async Task EnsureVoidableAsync(LedgerEntry entry, CancellationToken ct)
	{
		if (await VoidErrorAsync(entry, ct) is { } error)
			throw DomainException.Conflict(error);
	}

	private async Task<string?> VoidErrorAsync(LedgerEntry entry, CancellationToken ct)
	{
		if (entry.EntryType == LedgerEntryType.Refund)
			return PaymentErrors.RefundNotVoidable;
		if (!PaymentRules.IsEditable(entry))
			return PaymentErrors.EntryNotVoidable;
		if (await _ledger.FindReversalAsync(entry.Id, ct) is not null)
			return PaymentErrors.EntryAlreadyVoided;
		return null;
	}

	private static Dictionary<string, object?> VoidMetadata(LedgerEntry entry, LedgerEntry reversal) => new()
	{
		["reservationId"] = entry.ReservationPublicId, ["amount"] = entry.SignedAmount, ["reversalId"] = reversal.PublicId,
		["mode"] = entry.PaymentMode is { } m ? Codes.Of(m) : null, ["online"] = PaymentRules.IsOnline(entry.Source),
	};

	/// <summary>
	/// Chiave di un rimborso: la prenotazione, l'ultimo movimento letto e il metodo. Due rimborsi partiti insieme leggono gli
	/// stessi movimenti e producono la stessa chiave, quindi il secondo non si salva; un rimborso successivo, dopo nuovi
	/// incassi, ha un'altra chiave.
	/// </summary>
	private static string RefundKey(Guid reservationId, IReadOnlyList<LedgerEntry> entries, PaymentMode? mode)
		=> $"refund:{reservationId:N}:{entries.Max(e => e.Id)}:{(mode is { } m ? Codes.Of(m) : "none")}";

	private static ReservationPaymentTotals Totals(Guid reservationId, IReadOnlyList<LedgerEntry> entries)
	{
		var paid = entries.Sum(e => e.SignedAmount);
		var deposit = entries.Where(e => e.EntryType == LedgerEntryType.Deposit).Sum(e => e.SignedAmount);
		// il metodo prevalente non conta gli incassi stornati né i loro storni
		var reversed = HiddenIds(entries);
		var prevalent = entries.Where(e => e.Direction == LedgerDirection.In && e.PaymentMode is not null && !e.IsReversal && !reversed.Contains(e.Id))
			.GroupBy(e => e.PaymentMode!.Value)
			.OrderByDescending(g => g.Sum(e => e.SignedAmount))
			.Select(g => (PaymentMode?)g.Key)
			.FirstOrDefault();
		return new ReservationPaymentTotals(reservationId, paid, deposit, prevalent is { } m ? Codes.Of(m) : null);
	}

	/// <summary>Pubblica i totali aggiornati dopo un movimento scritto da un altro servizio (pagamenti online, rimborsi).</summary>
	public Task PublishTotalsAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default) => PublishAsync(propertyId, reservationId, ct);

	private async Task PublishAsync(Guid propertyId, Guid reservationId, CancellationToken ct)
	{
		var totals = Totals(reservationId, await _ledger.ListByReservationAsync(propertyId, reservationId, ct));
		await _events.PublishAsync(new ReservationPaymentsChanged(
			Guid.CreateVersion7(), _scope.UtcNow, propertyId, reservationId, totals.Paid, totals.Deposit, totals.PrevalentMode), ct);
	}

	private static EntryLabels LabelsOf(ReservationAuditLabels? labels)
		=> labels is null ? EntryLabels.None : new EntryLabels(labels.BookingNumber, labels.SpotLabel, labels.CustomerName);

	private static ReservationAuditLabels LabelsFor(LedgerEntry entry) => new(entry.BookingNumberSnapshot, entry.SpotLabelsSnapshot, entry.CustomerNameSnapshot);

	private static string? Trimmed(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

	private Task AuditAsync(
		string action, Guid propertyId, Guid? targetId, IReadOnlyDictionary<string, object?> metadata, ReservationAuditLabels? labels, CancellationToken ct)
		=> _audit.RecordAsync(action, propertyId, AuditActionCodes.Payment.Targets.LedgerEntry, targetId, metadata,
			labels?.BookingNumber, labels?.SpotLabel, ct: ct);
}
