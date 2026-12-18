using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Infrastructure.Repositories;

public sealed class OnlinePaymentRepository : IOnlinePaymentRepository
{
	private readonly DbContext _db;

	public OnlinePaymentRepository(DbContext db) => _db = db;

	// ----- Conti collegati -----

	public Task<ConnectedAccount?> FindActiveAccountAsync(Guid propertyId, CancellationToken ct = default)
		=> _db.ConnectedAccounts.FirstOrDefaultAsync(a => a.PropertyId == propertyId && a.RevokedAt == null, ct);

	public Task<ConnectedAccount?> FindAccountRowAsync(Guid propertyId, CancellationToken ct = default)
		=> _db.ConnectedAccounts.FirstOrDefaultAsync(a => a.PropertyId == propertyId, ct);

	public async Task<IReadOnlyList<ConnectedAccount>> ListAccountUsersAsync(string stripeAccountId, CancellationToken ct = default)
		=> await _db.ConnectedAccounts.Where(a => a.StripeAccountId == stripeAccountId && a.RevokedAt == null).ToListAsync(ct);

	public void Add(ConnectedAccount account) => _db.ConnectedAccounts.Add(account);

	public void Add(StripeConnectState state) => _db.StripeConnectStates.Add(state);

	public async Task<bool> TryConsumeStateAsync(string state, Guid userId, Guid propertyId, DateTime now, CancellationToken ct = default)
		=> await _db.StripeConnectStates
			.Where(s => s.State == state && s.UserId == userId && s.PropertyId == propertyId && s.UsedAt == null && s.ExpiresAt > now)
			.ExecuteUpdateAsync(u => u.SetProperty(s => s.UsedAt, now), ct) == 1;

	public Task<int> DeleteExpiredStatesAsync(DateTime before, CancellationToken ct = default)
		=> _db.StripeConnectStates.Where(s => s.ExpiresAt < before).ExecuteDeleteAsync(ct);

	// ----- Pagamenti -----

	public void Add(Charge charge) => _db.Charges.Add(charge);

	public Task<Charge?> FindChargeAsync(Guid publicId, CancellationToken ct = default)
		=> _db.Charges.FirstOrDefaultAsync(c => c.PublicId == publicId, ct);

	public Task<Charge?> FindChargeByIntentAsync(string intentId, CancellationToken ct = default)
		=> _db.Charges.FirstOrDefaultAsync(c => c.StripePaymentIntentId == intentId, ct);

	public Task<Charge?> FindChargeBySetupAsync(string setupIntentId, CancellationToken ct = default)
		=> _db.Charges.FirstOrDefaultAsync(c => c.StripeSetupIntentId == setupIntentId, ct);

	public Task<Charge?> FindChargeByStripeChargeAsync(string stripeChargeId, CancellationToken ct = default)
		=> _db.Charges.FirstOrDefaultAsync(c => c.StripeChargeId == stripeChargeId, ct);

	public Task<Charge?> FindChargeByIdAsync(long id, CancellationToken ct = default)
		=> _db.Charges.FirstOrDefaultAsync(c => c.Id == id, ct);

	public async Task<IReadOnlyList<Charge>> ListChargesByReservationAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		// i pagamenti dei link di gruppo con una quota della prenotazione, anche se il link è stato tolto dall'elenco
		var groupLinkIds = await GroupLinksOf(propertyId, reservationId).Select(l => (long?)l.Id).ToListAsync(ct);
		return await _db.Charges
			.Where(c => c.PropertyId == propertyId && (c.ReservationPublicId == reservationId || groupLinkIds.Contains(c.RequestLinkId)))
			.OrderByDescending(c => c.Id)
			.ToListAsync(ct);
	}

	public async Task<IReadOnlyList<Charge>> ListHoldsDueAsync(DateTime now, int max, CancellationToken ct = default)
		=> await _db.Charges.Where(c => c.Status == ChargeStatus.CardSaved && c.HoldAt <= now).OrderBy(c => c.HoldAt).Take(max).ToListAsync(ct);

	public async Task<IReadOnlyList<Charge>> ListReleasesDueAsync(DateTime now, int max, CancellationToken ct = default)
		=> await _db.Charges.Where(c => c.Status == ChargeStatus.Authorized && c.ReleaseAt <= now).OrderBy(c => c.ReleaseAt).Take(max).ToListAsync(ct);

	public async Task<IReadOnlyList<Charge>> ListExpiredAuthorizationsAsync(DateTime now, int max, CancellationToken ct = default)
		=> await _db.Charges.Where(c => c.Status == ChargeStatus.Authorized && c.CaptureBefore < now).OrderBy(c => c.CaptureBefore).Take(max).ToListAsync(ct);

	public async Task<bool> HasOpenMoneyAsync(Guid propertyId, CancellationToken ct = default)
		=> await _db.Charges.AnyAsync(c => c.PropertyId == propertyId && (c.Status == ChargeStatus.Authorized || c.Status == ChargeStatus.CardSaved), ct)
			|| await _db.Refunds.AnyAsync(r => r.PropertyId == propertyId && r.Status == RefundStatus.Pending, ct);

	// ----- Rimborsi -----

	public void Add(Domain.Entities.Refund refund) => _db.Refunds.Add(refund);

	public Task<Domain.Entities.Refund?> FindRefundByStripeIdAsync(string stripeRefundId, CancellationToken ct = default)
		=> _db.Refunds.FirstOrDefaultAsync(r => r.StripeRefundId == stripeRefundId, ct);

	public Task<Domain.Entities.Refund?> FindRefundAsync(Guid publicId, CancellationToken ct = default)
		=> _db.Refunds.FirstOrDefaultAsync(r => r.PublicId == publicId, ct);

	// ----- Link di pagamento -----

	public void Add(PaymentRequestLink link) => _db.PaymentRequestLinks.Add(link);

	public Task<PaymentRequestLink?> FindLinkAsync(Guid propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.PaymentRequestLinks.IgnoreQueryFilters().FirstOrDefaultAsync(l => l.PropertyId == propertyId && l.PublicId == publicId, ct);

	public Task<PaymentRequestLink?> FindPublicLinkAsync(Guid publicId, CancellationToken ct = default)
		=> _db.PaymentRequestLinks.IgnoreQueryFilters().FirstOrDefaultAsync(l => l.PublicId == publicId, ct);

	public Task<PaymentRequestLink?> FindLinkByIdAsync(long id, CancellationToken ct = default)
		=> _db.PaymentRequestLinks.IgnoreQueryFilters().FirstOrDefaultAsync(l => l.Id == id, ct);

	public async Task<IReadOnlyList<PaymentRequestLink>> FindLinksAsync(Guid propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await _db.PaymentRequestLinks.Where(l => l.PropertyId == propertyId && publicIds.Contains(l.PublicId)).ToListAsync(ct);

	public async Task<IReadOnlyList<PaymentRequestLink>> ListPendingLinksAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
		=> await _db.PaymentRequestLinks.IgnoreQueryFilters()
			.Where(l => l.PropertyId == propertyId && l.Status == PaymentRequestStatus.Pending
				&& (l.ReservationPublicId == reservationId || l.Allocations.Any(a => a.ReservationPublicId == reservationId)))
			.ToListAsync(ct);

	private IQueryable<PaymentRequestLink> GroupLinksOf(Guid propertyId, Guid reservationId)
		=> _db.PaymentRequestLinks.IgnoreQueryFilters()
			.Where(l => l.PropertyId == propertyId && l.GroupPublicId != null && l.Allocations.Any(a => a.ReservationPublicId == reservationId));

	public async Task<IReadOnlyList<PaymentRequestLink>> ListPendingLinksOfPropertyAsync(Guid propertyId, CancellationToken ct = default)
		=> await _db.PaymentRequestLinks.IgnoreQueryFilters()
			.Where(l => l.PropertyId == propertyId && l.Status == PaymentRequestStatus.Pending).ToListAsync(ct);

	public async Task<IReadOnlyList<PaymentRequestLink>> ListExpiredLinksAsync(DateTime now, int max, CancellationToken ct = default)
		=> await _db.PaymentRequestLinks.IgnoreQueryFilters()
			.Where(l => l.Status == PaymentRequestStatus.Pending && l.ExpiresAt <= now).OrderBy(l => l.ExpiresAt).Take(max).ToListAsync(ct);

	public async Task<IReadOnlyList<PaymentRequestLink>> ListLinksToRemindAsync(DateTime now, DateTime until, int max, CancellationToken ct = default)
		=> await _db.PaymentRequestLinks
			.Where(l => l.Status == PaymentRequestStatus.Pending && l.ReminderSentAt == null && l.RecipientEmail != null
				&& l.ExpiresAt > now && l.ExpiresAt <= until && l.Purpose == PaymentRequestPurpose.Payment)
			.OrderBy(l => l.ExpiresAt).Take(max).ToListAsync(ct);

	public async Task<(IReadOnlyList<PaymentRequestLink> Rows, int Total)> ListLinkTableAsync(
		PaymentLinkFilter filter, int page, int pageSize, CancellationToken ct = default)
	{
		var query = Filtered(filter);
		var total = await query.CountAsync(ct);
		var d = filter.Descending;
		IOrderedQueryable<PaymentRequestLink> sorted = filter.SortField switch
		{
			PaymentLinkTableFields.Amount => d ? query.OrderByDescending(l => l.Amount) : query.OrderBy(l => l.Amount),
			PaymentLinkTableFields.Status => d ? query.OrderByDescending(l => l.Status) : query.OrderBy(l => l.Status),
			PaymentLinkTableFields.ExpiresAt => d ? query.OrderByDescending(l => l.ExpiresAt) : query.OrderBy(l => l.ExpiresAt),
			PaymentLinkTableFields.PaidAt => d ? query.OrderByDescending(l => l.PaidAt) : query.OrderBy(l => l.PaidAt),
			PaymentLinkTableFields.BookingNumber => d
				? query.OrderByDescending(l => EF.Functions.Collate(l.BookingNumberSnapshot!, NaturalSort.Collation))
				: query.OrderBy(l => EF.Functions.Collate(l.BookingNumberSnapshot!, NaturalSort.Collation)),
			PaymentLinkTableFields.CustomerName => d
				? query.OrderByDescending(l => EF.Functions.Collate(l.CustomerNameSnapshot!, NaturalSort.Collation))
				: query.OrderBy(l => EF.Functions.Collate(l.CustomerNameSnapshot!, NaturalSort.Collation)),
			PaymentLinkTableFields.CreatedAt when !d => query.OrderBy(l => l.CreatedAt),
			_ => query.OrderByDescending(l => l.CreatedAt),
		};
		var rows = await sorted.ThenByDescending(l => l.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
		return (rows, total);
	}

	public async Task<IReadOnlyList<PaymentLinkTotalRow>> LinkTotalsAsync(PaymentLinkFilter filter, CancellationToken ct = default)
		=> await Filtered(filter)
			.GroupBy(l => l.Status)
			.Select(g => new PaymentLinkTotalRow(g.Key, g.Count(), g.Sum(l => l.Amount)))
			.ToListAsync(ct);

	private IQueryable<PaymentRequestLink> Filtered(PaymentLinkFilter f)
	{
		var query = _db.PaymentRequestLinks.AsNoTracking().Where(l => l.PropertyId == f.PropertyId && l.Purpose == PaymentRequestPurpose.Payment);
		if (f.Statuses.Count > 0)
			query = query.Where(l => f.Statuses.Contains(l.Status));
		if (f.From is { } from)
			query = query.Where(l => l.CreatedAt >= from);
		if (f.To is { } to)
			query = query.Where(l => l.CreatedAt < to);
		if (f.Search is { } search)
		{
			var pattern = LikePattern.Contains(search);
			query = query.Where(l => (l.BookingNumberSnapshot != null && EF.Functions.ILike(l.BookingNumberSnapshot, pattern, LikePattern.EscapeChar))
				|| (l.CustomerNameSnapshot != null && EF.Functions.ILike(l.CustomerNameSnapshot, pattern, LikePattern.EscapeChar))
				|| (l.SpotLabelsSnapshot != null && EF.Functions.ILike(l.SpotLabelsSnapshot, pattern, LikePattern.EscapeChar))
				|| (l.RecipientEmail != null && EF.Functions.ILike(l.RecipientEmail, pattern, LikePattern.EscapeChar))
				|| (l.GroupNameSnapshot != null && EF.Functions.ILike(l.GroupNameSnapshot, pattern, LikePattern.EscapeChar)));
		}
		return query;
	}

	// ----- Carte salvate -----

	public Task<CustomerGatewayProfile?> FindProfileAsync(Guid accountId, CancellationToken ct = default)
		=> _db.CustomerGatewayProfiles.FirstOrDefaultAsync(p => p.CustomerPublicId == accountId && p.ConnectedAccountId == null, ct);

	public void Add(CustomerGatewayProfile profile) => _db.CustomerGatewayProfiles.Add(profile);

	public async Task<IReadOnlyList<CustomerGatewayProfile>> ListUnusedProfilesAsync(DateTime before, int max, CancellationToken ct = default)
		=> await _db.CustomerGatewayProfiles.Where(p => (p.LastUsedAt ?? p.CreatedAt) < before).OrderBy(p => p.Id).Take(max).ToListAsync(ct);

	public void Remove(CustomerGatewayProfile profile) => _db.CustomerGatewayProfiles.Remove(profile);

	// ----- Riepilogo delle commissioni -----

	public async Task<(IReadOnlyList<Charge> Rows, int Total)> ListCommissionTableAsync(
		CommissionReportFilter filter, int page, int pageSize, CancellationToken ct = default)
	{
		var query = Commissions(filter);
		var total = await query.CountAsync(ct);
		var d = filter.Descending;
		IOrderedQueryable<Charge> sorted = filter.SortField switch
		{
			CommissionTableFields.Amount => d ? query.OrderByDescending(c => c.Amount) : query.OrderBy(c => c.Amount),
			CommissionTableFields.Total => d ? query.OrderByDescending(c => c.Amount + c.ApplicationFeeAmount) : query.OrderBy(c => c.Amount + c.ApplicationFeeAmount),
			CommissionTableFields.Commission => d ? query.OrderByDescending(c => c.ApplicationFeeAmount) : query.OrderBy(c => c.ApplicationFeeAmount),
			CommissionTableFields.StayFrom => d ? query.OrderByDescending(c => c.StayFrom) : query.OrderBy(c => c.StayFrom),
			CommissionTableFields.Channel => d ? query.OrderByDescending(c => c.Channel) : query.OrderBy(c => c.Channel),
			CommissionTableFields.PropertyName => d
				? query.OrderByDescending(c => EF.Functions.Collate(c.PropertyNameSnapshot!, NaturalSort.Collation))
				: query.OrderBy(c => EF.Functions.Collate(c.PropertyNameSnapshot!, NaturalSort.Collation)),
			CommissionTableFields.CustomerName => d
				? query.OrderByDescending(c => EF.Functions.Collate(c.CustomerNameSnapshot!, NaturalSort.Collation))
				: query.OrderBy(c => EF.Functions.Collate(c.CustomerNameSnapshot!, NaturalSort.Collation)),
			CommissionTableFields.PaidAt when !d => query.OrderBy(c => c.CapturedAt),
			_ => query.OrderByDescending(c => c.CapturedAt),
		};
		var rows = await sorted.ThenByDescending(c => c.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
		return (rows, total);
	}

	public async Task<CommissionReportTotals> CommissionTotalsAsync(CommissionReportFilter filter, CancellationToken ct = default)
		=> await Commissions(filter)
			.GroupBy(_ => 1)
			.Select(g => new CommissionReportTotals(g.Count(), g.Sum(c => c.Amount), g.Sum(c => c.Amount + c.ApplicationFeeAmount), g.Sum(c => c.ApplicationFeeAmount)))
			.FirstOrDefaultAsync(ct) ?? new CommissionReportTotals(0, 0, 0, 0);

	private IQueryable<Charge> Commissions(CommissionReportFilter f)
	{
		var query = _db.Charges.AsNoTracking().Where(c =>
			c.CapturedAt != null && (c.Status == ChargeStatus.Succeeded || c.Status == ChargeStatus.PartiallyRefunded || c.Status == ChargeStatus.Refunded));
		if (f.PropertyIds.Count > 0)
			query = query.Where(c => f.PropertyIds.Contains(c.PropertyId));
		if (f.Channels.Count > 0)
			query = query.Where(c => f.Channels.Contains(c.Channel));
		if (f.From is { } from)
			query = query.Where(c => c.CapturedAt >= from);
		if (f.To is { } to)
			query = query.Where(c => c.CapturedAt < to);
		if (f.TotalMin is { } min)
			query = query.Where(c => c.Amount + c.ApplicationFeeAmount >= min);
		if (f.TotalMax is { } max)
			query = query.Where(c => c.Amount + c.ApplicationFeeAmount <= max);
		if (f.Search is { } search)
		{
			var pattern = LikePattern.Contains(search);
			query = query.Where(c => (c.CustomerNameSnapshot != null && EF.Functions.ILike(c.CustomerNameSnapshot, pattern, LikePattern.EscapeChar))
				|| (c.PropertyNameSnapshot != null && EF.Functions.ILike(c.PropertyNameSnapshot, pattern, LikePattern.EscapeChar))
				|| (c.PropertyCitySnapshot != null && EF.Functions.ILike(c.PropertyCitySnapshot, pattern, LikePattern.EscapeChar))
				|| (c.BookingNumberSnapshot != null && EF.Functions.ILike(c.BookingNumberSnapshot, pattern, LikePattern.EscapeChar)));
		}
		return query;
	}

	// ----- Webhook -----

	public async Task<bool> TryAddEventAsync(WebhookEvent webhookEvent, CancellationToken ct = default)
	{
		_db.WebhookEvents.Add(webhookEvent);
		try
		{
			await _db.SaveChangesAsync(ct);
			return true;
		}
		catch (DbUpdateException ex) when (DbErrors.ViolatedConstraint(ex) == "uq_payment_webhook_events_external")
		{
			_db.Entry(webhookEvent).State = EntityState.Detached;
			return false;
		}
	}

	public async Task<IReadOnlyList<long>> ListEventsToProcessAsync(DateTime now, int max, CancellationToken ct = default)
		=> await _db.WebhookEvents.AsNoTracking()
			.Where(e => e.ProcessingStatus == WebhookProcessingStatus.Received
				|| (e.ProcessingStatus == WebhookProcessingStatus.Failed && e.NextAttemptAt != null && e.NextAttemptAt <= now))
			.OrderBy(e => e.ReceivedAt)
			.Select(e => e.Id)
			.Take(max)
			.ToListAsync(ct);

	public Task<WebhookEvent?> FindEventAsync(long id, CancellationToken ct = default)
		=> _db.WebhookEvents.FirstOrDefaultAsync(e => e.Id == id, ct);

	// ----- Salvataggio -----

	public Task SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);

	public async Task<bool> TrySaveChangesAsync(CancellationToken ct = default)
	{
		try
		{
			await _db.SaveChangesAsync(ct);
			return true;
		}
		catch (DbUpdateConcurrencyException)
		{
			DiscardChanges();
			return false;
		}
		catch (DbUpdateException ex) when (DbErrors.ViolatedConstraint(ex) is not null)
		{
			DiscardChanges();
			return false;
		}
	}

	public void DiscardChanges() => _db.ChangeTracker.Clear();
}
