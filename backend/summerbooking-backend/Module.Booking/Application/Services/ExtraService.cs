using BuildingBlocks.Application.Validation;
using Module.Booking.Application.Abstractions;
using Module.Booking.Application.Dtos;
using Module.Booking.Application.Validators;
using Module.Booking.Domain;
using Module.Booking.Domain.Entities;
using Module.Booking.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Payment;

namespace Module.Booking.Application.Services;

/// <summary>
/// Extra della prenotazione: voci che aumentano il dovuto, con la loro aliquota IVA. Il totale della prenotazione li
/// comprende sempre, anche con il prezzo scritto a mano; si possono segnare pagati subito con un incasso a parte.
/// </summary>
public sealed class ExtraService
{
	private readonly IReservationRepository _reservations;
	private readonly IExtraRepository _extras;
	private readonly IReservationPayments _payments;
	private readonly ReservationService _reservationService;
	private readonly SpotDirectory _spots;
	private readonly BookingScope _scope;
	private readonly BookingAudit _audit;
	private readonly CreateExtraValidator _createValidator;
	private readonly UpdateExtraValidator _updateValidator;

	public ExtraService(
		IReservationRepository reservations, IExtraRepository extras, IReservationPayments payments, ReservationService reservationService,
		SpotDirectory spots, BookingScope scope, BookingAudit audit, CreateExtraValidator createValidator, UpdateExtraValidator updateValidator)
	{
		_reservations = reservations;
		_extras = extras;
		_payments = payments;
		_reservationService = reservationService;
		_spots = spots;
		_scope = scope;
		_audit = audit;
		_createValidator = createValidator;
		_updateValidator = updateValidator;
	}

	public async Task<IReadOnlyList<ReservationExtraDto>> ListAsync(Guid reservationId, CancellationToken ct = default)
	{
		var reservation = await _reservations.GetAsync(_scope.PropertyId, reservationId, includeTrashed: true, ct)
			?? throw DomainException.NotFound(BookingErrors.ReservationNotFound);
		await EnsureVisibleAsync(reservation, ct);
		return (await _extras.ListAsync([reservation.Id], ct)).Select(ToDto).ToList();
	}

	/// <summary>
	/// Nuovo extra; con «pagato» si registra subito l'incasso dell'importo. La prenotazione resta bloccata fino alla fine,
	/// come per la spunta «Pagato».
	/// </summary>
	public async Task<ReservationDto> CreateAsync(Guid reservationId, CreateExtraRequest request, CancellationToken ct = default)
	{
		_createValidator.EnsureValid(request);
		if (request.Paid && !_scope.CanRecordPayments)
			throw DomainException.Forbidden(BookingErrors.PaymentForbidden);
		Reservation reservation;
		BookingExtra extra;
		await using (var tx = await _reservations.BeginTransactionAsync(ct))
		{
			await _reservations.LockAsync(_scope.PropertyId, reservationId, ct);
			reservation = await LoadActiveAsync(reservationId, ct);
			var current = await _extras.ListAsync([reservation.Id], ct);
			extra = BookingExtra.Create(reservation, request.Description!, request.Amount, request.VatRate ?? BookingExtra.DefaultVatRate,
				request.Date ?? _scope.Today, request.Note, _scope.UserId);
			_extras.Add(extra);
			reservation.SetExtrasTotal(current.Sum(e => e.Amount) + extra.Amount);
			reservation.Touch(_scope.UserId);
			await _reservations.SaveChangesAsync(ct);
			if (request.Paid)
			{
				var entry = await _payments.RecordAsync(new ReservationPaymentInput(
					reservation.PropertyId, reservation.PublicId, extra.Amount, request.Mode, false, reservation.CustomerId,
					reservation.StayFrom, reservation.StayTo, PaymentLabels.Of(reservation), Note: extra.Description), ct);
				extra.MarkPaid(entry);
				await _reservations.SaveChangesAsync(ct);
			}
			await tx.CommitAsync(ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Booking.ReservationExtraAdded, reservation, Metadata(extra, new()
		{
			["paid"] = request.Paid, ["mode"] = request.Paid ? request.Mode : null,
		}), ct: ct);
		return await _reservationService.ToDtoAsync(reservation, [], ct);
	}

	/// <summary>Modifica dell'extra; l'eventuale incasso registrato alla creazione resta com'è.</summary>
	public async Task<ReservationDto> UpdateAsync(Guid reservationId, Guid extraId, UpdateExtraRequest request, CancellationToken ct = default)
	{
		_updateValidator.EnsureValid(request);
		Reservation reservation;
		BookingExtra extra;
		decimal previousAmount;
		await using (var tx = await _reservations.BeginTransactionAsync(ct))
		{
			await _reservations.LockAsync(_scope.PropertyId, reservationId, ct);
			reservation = await LoadActiveAsync(reservationId, ct);
			var current = await _extras.ListAsync([reservation.Id], ct);
			extra = current.FirstOrDefault(e => e.PublicId == extraId) ?? throw DomainException.NotFound(BookingErrors.ExtraNotFound);
			previousAmount = extra.Amount;
			extra.Update(request.Description!, request.Amount, request.VatRate ?? extra.VatRate, request.Date ?? extra.ExtraDate,
				request.Note, _scope.UserId);
			reservation.SetExtrasTotal(current.Sum(e => e.Amount));
			reservation.Touch(_scope.UserId);
			await _reservations.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Booking.ReservationExtraUpdated, reservation,
			Metadata(extra, new() { ["previousAmount"] = previousAmount }), ct: ct);
		return await _reservationService.ToDtoAsync(reservation, [], ct);
	}

	/// <summary>Extra tolto (cancellazione logica): il dovuto cala. L'eventuale incasso fatto alla creazione resta.</summary>
	public async Task<ReservationDto> DeleteAsync(Guid reservationId, Guid extraId, CancellationToken ct = default)
	{
		Reservation reservation;
		BookingExtra extra;
		await using (var tx = await _reservations.BeginTransactionAsync(ct))
		{
			await _reservations.LockAsync(_scope.PropertyId, reservationId, ct);
			reservation = await LoadActiveAsync(reservationId, ct);
			var current = await _extras.ListAsync([reservation.Id], ct);
			extra = current.FirstOrDefault(e => e.PublicId == extraId) ?? throw DomainException.NotFound(BookingErrors.ExtraNotFound);
			_extras.Remove(extra);
			reservation.SetExtrasTotal(current.Where(e => e != extra).Sum(e => e.Amount));
			reservation.Touch(_scope.UserId);
			await _reservations.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Booking.ReservationExtraDeleted, reservation, Metadata(extra, []), ct: ct);
		return await _reservationService.ToDtoAsync(reservation, [], ct);
	}

	public static ReservationExtraDto ToDto(BookingExtra e)
		=> new(e.PublicId, e.Description, e.Amount, e.VatRate, e.ExtraDate, e.Note, e.PaymentEntryId is not null, e.PaymentEntryId, e.CreatedAt,
			e.CreatedByUserId);

	private static Dictionary<string, object?> Metadata(BookingExtra extra, Dictionary<string, object?> more)
	{
		var metadata = new Dictionary<string, object?>
		{
			["description"] = extra.Description, ["amount"] = extra.Amount, ["vatRate"] = extra.VatRate, ["date"] = extra.ExtraDate,
		};
		foreach (var (key, value) in more)
			metadata[key] = value;
		return metadata;
	}

	private async Task<Reservation> LoadActiveAsync(Guid id, CancellationToken ct)
	{
		var reservation = await _reservations.GetAsync(_scope.PropertyId, id, includeTrashed: false, ct)
			?? throw DomainException.NotFound(BookingErrors.ReservationNotFound);
		if (reservation.Status == ReservationStatus.Cancelled)
			throw DomainException.Conflict(BookingErrors.ReservationCancelled);
		await EnsureVisibleAsync(reservation, ct);
		return reservation;
	}

	private async Task EnsureVisibleAsync(Reservation reservation, CancellationToken ct)
	{
		if (!await _spots.CanSeeAsync(reservation, ct))
			throw DomainException.NotFound(BookingErrors.ReservationNotFound);
	}
}
