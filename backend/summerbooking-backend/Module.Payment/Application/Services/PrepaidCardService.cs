using System.Globalization;
using BuildingBlocks.Application.Validation;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Contracts.Identity;
using Shared.Contracts.Notification;
using Shared.Dtos;
using Shared.Localization;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Tessere prepagate: una per cliente e stabilimento, virtuale (numero generato dal programma), credito che non scade.
/// La ricarica è un incasso con metodo e giorno e compare in «Transazioni»; l'addebito dal gestionale scala il credito
/// (mai sotto zero) e non è un pagamento di una prenotazione.
/// </summary>
public sealed class PrepaidCardService
{
	/// <summary>Movimenti mostrati nel dettaglio di una tessera, dal più recente.</summary>
	public const int MovementsShown = 200;

	private readonly IWalletRepository _wallets;
	private readonly PaymentScope _scope;
	private readonly ICustomerDirectory _customers;
	private readonly IBookingCatalog _catalog;
	private readonly ITransactionalEmailSender _email;
	private readonly PaymentAudit _audit;
	private readonly PrepaidCardQueryValidator _queryValidator;
	private readonly TopUpValidator _topUpValidator;
	private readonly ChargeValidator _chargeValidator;

	public PrepaidCardService(
		IWalletRepository wallets, PaymentScope scope, ICustomerDirectory customers, IBookingCatalog catalog, ITransactionalEmailSender email,
		PaymentAudit audit, PrepaidCardQueryValidator queryValidator, TopUpValidator topUpValidator, ChargeValidator chargeValidator)
	{
		_wallets = wallets;
		_scope = scope;
		_customers = customers;
		_catalog = catalog;
		_email = email;
		_audit = audit;
		_queryValidator = queryValidator;
		_topUpValidator = topUpValidator;
		_chargeValidator = chargeValidator;
	}

	public async Task<TablePage<PrepaidCardRowDto>> ListAsync(TableQuery query, CancellationToken ct = default)
	{
		_queryValidator.EnsureValid(query);
		var propertyId = _scope.PropertyId;
		var search = query.SearchText;
		IReadOnlyList<Guid> customerIds = search is null ? [] : await _customers.SearchAllAsync(propertyId, search, false, ct);
		var withCredit = query.FilterValues(PrepaidCardTableFields.WithCredit).FirstOrDefault() is { } v ? v == "true" : (bool?)null;
		var (rows, total) = await _wallets.ListTableAsync(
			new WalletFilter(propertyId, search, customerIds, withCredit, query.SortField, query.Descending), query.Page, query.PageSize, ct);
		var names = await NamesAsync(propertyId, rows.Select(r => r.CustomerId).ToList(), ct);
		return new TablePage<PrepaidCardRowDto>(total, rows.Select(w => new PrepaidCardRowDto(
			w.PublicId, w.CardNumber ?? "", w.CustomerId, names.GetValueOrDefault(w.CustomerId)?.FullName, w.Balance, w.OpenedAt, w.LastMovementAt)).ToList());
	}

	public async Task<PrepaidCardDto> GetAsync(Guid id, CancellationToken ct = default)
	{
		var wallet = await _wallets.FindAsync(_scope.PropertyId, id, ct);
		if (wallet is null || !wallet.IsActive)
			throw DomainException.NotFound(PaymentErrors.PrepaidCardNotFound);
		return await DtoAsync(wallet, ct);
	}

	/// <summary>
	/// Tessere del cliente collegato, in tutti gli stabilimenti in cui ne ha una (area del cliente): saldo e movimenti.
	/// </summary>
	public async Task<IReadOnlyList<MyPrepaidCardDto>> ListMineAsync(Guid accountId, CancellationToken ct = default)
	{
		var customers = await _customers.ListForAccountAsync(accountId, ct);
		if (customers.Count == 0)
			return [];
		var wallets = await _wallets.ListByCustomersAsync(customers.Select(c => c.CustomerId).ToList(), ct);
		var result = new List<MyPrepaidCardDto>(wallets.Count);
		foreach (var w in wallets.Where(w => customers.Any(c => c.PropertyId == w.PropertyId && c.CustomerId == w.CustomerId)))
			result.Add(new MyPrepaidCardDto(w.PublicId, w.PropertyId, w.CardNumber ?? "", w.Balance, w.LastMovementAt, await MovementsAsync(w.Id, ct)));
		return result;
	}

	/// <summary>La tessera del cliente nello stabilimento, se ce l'ha (dettaglio del cliente, cassa).</summary>
	public async Task<PrepaidCardDto?> FindByCustomerAsync(Guid customerId, CancellationToken ct = default)
		=> await _wallets.FindByCustomerAsync(_scope.PropertyId, customerId, ct) is { } wallet ? await DtoAsync(wallet, ct) : null;

	/// <summary>
	/// Nuova tessera per un cliente con almeno un contatto (email o telefono), così la si può mandare. Un cliente ha una
	/// sola tessera nello stabilimento.
	/// </summary>
	public async Task<PrepaidCardDto> OpenAsync(OpenPrepaidCardRequest request, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		var customer = (await _customers.ListAsync(propertyId, [request.CustomerId], ct)).FirstOrDefault()
			?? throw DomainException.NotFound(PaymentErrors.PrepaidCardCustomerNotFound);
		if (string.IsNullOrWhiteSpace(customer.Email) && string.IsNullOrWhiteSpace(customer.Phone))
			throw DomainException.Unprocessable(PaymentErrors.PrepaidCardCustomerWithoutContacts);
		if (await _wallets.FindByCustomerAsync(propertyId, request.CustomerId, ct) is not null)
			throw DomainException.Conflict(PaymentErrors.PrepaidCardExists);

		var wallet = WalletAccount.OpenPrepaidCard(propertyId, request.CustomerId, await PrepaidCards.NewNumberAsync(_wallets, propertyId, ct), _scope.UtcNow);
		_wallets.Add(wallet);
		// due aperture contemporanee per lo stesso cliente si fermano sull'indice unico (409 dalla mappa dei vincoli)
		await _wallets.SaveChangesAsync(ct);
		await AuditAsync(AuditActionCodes.Payment.PrepaidCardOpened, wallet, new Dictionary<string, object?> { ["customerId"] = wallet.CustomerId }, ct);
		return await DtoAsync(wallet, ct);
	}

	/// <summary>
	/// Ricarica: il credito sale e nasce un incasso (con metodo, giorno e nota) che compare in «Transazioni». Tessera e
	/// incasso si salvano insieme.
	/// </summary>
	public async Task<PrepaidCardDto> TopUpAsync(Guid id, TopUpRequest request, CancellationToken ct = default)
	{
		_topUpValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		WalletAccount wallet;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			wallet = await LockActiveAsync(propertyId, id, ct);
			var customerName = (await NamesAsync(propertyId, [wallet.CustomerId], ct)).GetValueOrDefault(wallet.CustomerId)?.FullName;
			var occurredAt = _scope.OccurredAt(request.Date);
			PaymentMode? mode = request.Mode is { } m && Codes.TryParse<PaymentMode>(m, out var parsed) ? parsed : null;
			var entry = LedgerEntry.TopUp(propertyId, request.Amount, mode, wallet.CustomerId, customerName, _scope.UserId, occurredAt, Trimmed(request.Note));
			_wallets.AddLedgerEntry(entry);
			_wallets.AddMovement(wallet.Credit(request.Amount, WalletMovementSource.TopUp, _scope.UserId, occurredAt).WithLedgerEntry(entry.PublicId));
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
			await AuditAsync(AuditActionCodes.Payment.PrepaidCardToppedUp, wallet, new Dictionary<string, object?>
			{
				["amount"] = request.Amount, ["mode"] = request.Mode, ["balance"] = wallet.Balance, ["ledgerEntryId"] = entry.PublicId,
			}, ct);
		}
		return await DtoAsync(wallet, ct);
	}

	/// <summary>Addebito dal gestionale: scala il credito, mai sotto zero.</summary>
	public async Task<PrepaidCardDto> ChargeAsync(Guid id, ChargeRequest request, CancellationToken ct = default)
	{
		_chargeValidator.EnsureValid(request);
		var items = request.Items ?? [];
		if (items.Count > 0 && items.Sum(i => decimal.Round(i.UnitPrice * i.Quantity, 2, MidpointRounding.AwayFromZero)) != request.Amount)
			throw DomainException.Unprocessable(PaymentErrors.ChargeItemsMismatch);
		var propertyId = _scope.PropertyId;
		WalletAccount wallet;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			wallet = await LockActiveAsync(propertyId, id, ct);
			if (request.Amount > wallet.Balance)
				throw DomainException.Unprocessable(PaymentErrors.PrepaidCardInsufficientCredit, new Dictionary<string, object?> { ["balance"] = wallet.Balance });
			var movement = wallet.Debit(request.Amount, WalletMovementSource.ServiceConsumption, _scope.UserId, _scope.UtcNow);
			if (items.Count == 0)
				movement.WithItem(request.Description!.Trim(), 1, request.Amount, null);
			foreach (var item in items)
				movement.WithItem(item.Description.Trim(), item.Quantity, item.UnitPrice, item.SaleItemId);
			_wallets.AddMovement(movement);
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
			await AuditAsync(AuditActionCodes.Payment.PrepaidCardCharged, wallet, new Dictionary<string, object?>
			{
				["amount"] = request.Amount, ["balance"] = wallet.Balance, ["movementId"] = movement.PublicId,
			}, ct);
		}
		return await DtoAsync(wallet, ct);
	}

	/// <summary>Annullo di un addebito: il credito torna tutto. Le ricariche non si annullano.</summary>
	public async Task<PrepaidCardDto> ReverseChargeAsync(Guid id, Guid movementId, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		WalletAccount wallet;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			wallet = await LockActiveAsync(propertyId, id, ct);
			var original = await _wallets.FindMovementAsync(wallet.Id, movementId, ct)
				?? throw DomainException.NotFound(PaymentErrors.PrepaidCardMovementNotFound);
			if (original.MovementType != WalletMovementType.Debit || original.Source != WalletMovementSource.ServiceConsumption
				|| await _wallets.IsReversedAsync(original.Id, ct))
				throw DomainException.Conflict(PaymentErrors.PrepaidCardMovementNotReversible);
			var reversal = wallet.Credit(original.Amount, WalletMovementSource.Reversal, _scope.UserId, _scope.UtcNow).Reversing(original);
			_wallets.AddMovement(reversal);
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
			await AuditAsync(AuditActionCodes.Payment.PrepaidCardChargeReversed, wallet, new Dictionary<string, object?>
			{
				["amount"] = original.Amount, ["balance"] = wallet.Balance, ["movementId"] = original.PublicId,
			}, ct);
		}
		return await DtoAsync(wallet, ct);
	}

	/// <summary>Eliminazione: con credito residuo serve la conferma, e il credito si perde.</summary>
	public async Task DeleteAsync(Guid id, DeletePrepaidCardRequest request, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		await using (await _wallets.BeginTransactionAsync(ct))
		{
			var wallet = await LockActiveAsync(propertyId, id, ct);
			if (wallet.Balance > 0 && !request.Confirm)
				throw DomainException.Conflict(PaymentErrors.PrepaidCardHasCredit, new Dictionary<string, object?> { ["balance"] = wallet.Balance });
			wallet.Close();
			_wallets.Remove(wallet);
			await _wallets.SaveChangesAsync(ct);
			await _wallets.CommitAsync(ct);
			await AuditAsync(AuditActionCodes.Payment.PrepaidCardDeleted, wallet, new Dictionary<string, object?> { ["lostCredit"] = wallet.Balance }, ct);
		}
	}

	/// <summary>Manda la tessera all'email del titolare. Per WhatsApp e stampa il frontend usa i dati del dettaglio.</summary>
	public async Task SendAsync(Guid id, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		var wallet = await _wallets.FindAsync(propertyId, id, ct);
		if (wallet is null || !wallet.IsActive)
			throw DomainException.NotFound(PaymentErrors.PrepaidCardNotFound);
		var customer = (await NamesAsync(propertyId, [wallet.CustomerId], ct)).GetValueOrDefault(wallet.CustomerId);
		if (customer?.Email is not { Length: > 0 } email)
			throw DomainException.Unprocessable(PaymentErrors.PrepaidCardWithoutEmail);
		var propertyName = (await _catalog.FindOnlineRulesAsync(propertyId, ct))?.PropertyName ?? "";
		await _email.SendAsync(new TransactionalEmail(TransactionalEmailKind.PrepaidCard, email, "it", new Dictionary<string, string>
		{
			[EmailPlaceholders.FirstName] = customer.FullName ?? "",
			[EmailPlaceholders.PropertyName] = propertyName,
			[EmailPlaceholders.CardNumber] = wallet.CardNumber ?? "",
			[EmailPlaceholders.Amount] = wallet.Balance.ToString("N2", CultureInfo.GetCultureInfo("it-IT")),
		}), ct);
		await AuditAsync(AuditActionCodes.Payment.PrepaidCardSent, wallet, new Dictionary<string, object?> { ["email"] = MaskedEmail(email) }, ct);
	}

	private async Task<WalletAccount> LockActiveAsync(Guid propertyId, Guid id, CancellationToken ct)
	{
		var wallet = await _wallets.FindForUpdateAsync(propertyId, id, ct);
		if (wallet is null || !wallet.IsActive)
			throw DomainException.NotFound(PaymentErrors.PrepaidCardNotFound);
		return wallet;
	}

	private async Task<PrepaidCardDto> DtoAsync(WalletAccount wallet, CancellationToken ct)
	{
		var customer = (await NamesAsync(wallet.PropertyId, [wallet.CustomerId], ct)).GetValueOrDefault(wallet.CustomerId);
		return new PrepaidCardDto(
			wallet.PublicId, wallet.CardNumber ?? "", wallet.CustomerId, customer?.FullName, customer?.Email, wallet.Balance, wallet.OpenedAt,
			wallet.LastMovementAt, await MovementsAsync(wallet.Id, ct));
	}

	internal async Task<IReadOnlyList<PrepaidCardMovementDto>> MovementsAsync(long walletId, CancellationToken ct)
	{
		var movements = await _wallets.ListMovementsAsync(walletId, MovementsShown, ct);
		var reversed = movements.Where(m => m.ReversesTransactionId is not null).Select(m => m.ReversesTransactionId!.Value).ToHashSet();
		return movements.Select(m => new PrepaidCardMovementDto(
			m.PublicId, Codes.Of(m.Source), m.MovementType == WalletMovementType.Credit ? m.Amount : -m.Amount, m.BalanceAfter, m.OccurredAt,
			m.Items.Select(i => new PrepaidCardItemDto(i.DescriptionSnapshot, i.Quantity, i.UnitPrice, i.LineTotal)).ToList(),
			m.MovementType == WalletMovementType.Debit && m.Source == WalletMovementSource.ServiceConsumption && !reversed.Contains(m.Id))).ToList();
	}

	private async Task<IReadOnlyDictionary<Guid, CustomerCard>> NamesAsync(Guid propertyId, IReadOnlyCollection<Guid> ids, CancellationToken ct)
		=> ids.Count == 0
			? new Dictionary<Guid, CustomerCard>()
			: (await _customers.ListAsync(propertyId, ids.Distinct().ToList(), ct)).ToDictionary(c => c.Id);

	private static string? Trimmed(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

	private static string MaskedEmail(string email)
	{
		var at = email.IndexOf('@');
		return at <= 1 ? "***" + email[Math.Max(at, 0)..] : email[0] + "***" + email[at..];
	}

	private Task AuditAsync(string action, WalletAccount wallet, IReadOnlyDictionary<string, object?> metadata, CancellationToken ct)
	{
		var data = new Dictionary<string, object?>(metadata) { ["cardNumber"] = wallet.CardNumber };
		return _audit.RecordAsync(action, wallet.PropertyId, AuditActionCodes.Payment.Targets.PrepaidCard, wallet.PublicId, data, ct: ct);
	}
}
