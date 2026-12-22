namespace Module.Booking.Domain;

/// <summary>Codici di errore stabili del modulo Booking, tradotti dal frontend.</summary>
public static class BookingErrors
{
	public const string PropertyRequired = "booking.property_required";
	public const string PropertyNotFound = "booking.property_not_found";
	public const string ReservationNotFound = "booking.reservation_not_found";
	public const string LineNotFound = "booking.line_not_found";
	public const string HoldNotFound = "booking.hold_not_found";
	public const string SpotNotFound = "booking.spot_not_found";
	public const string SpotNotBookable = "booking.spot_not_bookable";
	public const string SpotNotAllowed = "booking.spot_not_allowed";
	public const string SpotUnavailable = "booking.spot_unavailable";
	/// <summary>Una postazione da prezzare senza pacchetto né listino della convenzione (per esempio una riga importata cambiata).</summary>
	public const string PackageRequired = "booking.package_required";
	public const string AreaFull = "booking.area_full";
	public const string CustomerNotFound = "booking.customer_not_found";
	public const string CustomerNameRequired = "booking.customer_name_required";
	public const string CustomerBlacklisted = "booking.customer_blacklisted";
	public const string ReservationCancelled = "booking.reservation_cancelled";
	public const string ReservationTrashed = "booking.reservation_trashed";
	public const string ReservationNotInTrash = "booking.reservation_not_in_trash";
	public const string RestoreWindowExpired = "booking.restore_window_expired";
	public const string RefundRequiresVoidReceipts = "booking.refund_requires_void_receipts";
	public const string PaymentExceedsBalance = "booking.payment_exceeds_balance";
	public const string NothingToPay = "booking.nothing_to_pay";
	public const string AlreadyMarkedPaid = "booking.already_marked_paid";
	public const string NotMarkedPaid = "booking.not_marked_paid";
	public const string NotCheckedIn = "booking.not_checked_in";
	public const string DayNotInReservation = "booking.day_not_in_reservation";
	public const string MoveOutsideLine = "booking.move_outside_line";
	public const string PasswordInvalid = "booking.password_invalid";
	public const string PricingForbidden = "booking.pricing_forbidden";
	public const string PaymentForbidden = "booking.payment_forbidden";
	public const string RefundForbidden = "booking.refund_forbidden";

	/// <summary>«Eliminare gli incassi?» vale solo senza rimborso: con il rimborso incassi e rimborsi restano.</summary>
	public const string DeletePaymentsWithRefund = "booking.delete_payments_with_refund";

	/// <summary>Chi elimina la prenotazione non può eliminare gli incassi.</summary>
	public const string DeletePaymentsForbidden = "booking.delete_payments_forbidden";

	/// <summary>Il voucher è al posto del rimborso: serve lo stesso permesso.</summary>
	public const string VoucherForbidden = "booking.voucher_forbidden";

	/// <summary>Voucher per una prenotazione il cui cliente non ha l'email: il gestore deve dare l'indirizzo.</summary>
	public const string VoucherEmailRequired = "booking.voucher_email_required";

	/// <summary>Ripristino di una prenotazione il cui voucher è già stato usato.</summary>
	public const string VoucherAlreadyUsed = "booking.voucher_already_used";
	public const string GroupNotFound = "booking.group_not_found";
	public const string GroupNameTaken = "booking.group_name_taken";
	public const string AlreadyInGroup = "booking.already_in_group";
	public const string GroupEmpty = "booking.group_empty";
	public const string AlreadyRenewed = "booking.already_renewed";
	public const string NextSeasonMissing = "booking.next_season_missing";
	public const string RenewalOutsideNextSeason = "booking.renewal_outside_next_season";
	public const string RenewalPeriodMissing = "booking.renewal_period_missing";
	public const string RenewalPackageMissing = "booking.renewal_package_missing";
	public const string SplitNeedsTwoSpots = "booking.split_needs_two_spots";
	public const string SplitSharesInvalid = "booking.split_shares_invalid";
	public const string SwapNoCommonDays = "booking.swap_no_common_days";
	public const string SwapSameReservation = "booking.swap_same_reservation";
	public const string SharingDisabled = "booking.sharing_disabled";
	public const string SharingMinDays = "booking.sharing_min_days";
	public const string SharingSeasonalOnly = "booking.sharing_seasonal_only";
	public const string SharingNotForArticle = "booking.sharing_not_for_article";
	public const string DayNotReleasable = "booking.day_not_releasable";
	public const string DayAlreadyReleased = "booking.day_already_released";
	public const string OfferNotFound = "booking.offer_not_found";
	public const string OfferAlreadyTaken = "booking.offer_already_taken";
	public const string DiscountExhausted = "booking.discount_exhausted";
	public const string VersionConflict = "booking.version_conflict";
	public const string AttachmentTooLarge = "booking.attachment_too_large";
	public const string AttachmentType = "booking.attachment_type";
	public const string AttachmentLimit = "booking.attachment_limit";
	public const string AttachmentNotFound = "booking.attachment_not_found";
	public const string ExtraNotFound = "booking.extra_not_found";
	public const string OnlineUnavailable = "booking.online_unavailable";
	public const string HumanVerificationFailed = "booking.human_verification_failed";
	public const string OnlinePaymentMethodNotAllowed = "booking.online_payment_method_not_allowed";
	public const string OnlineContactsRequired = "booking.online_contacts_required";
	public const string OnlineContactsOnly = "booking.online_contacts_only";
	public const string OnlineNotAllowed = "booking.online_not_allowed";
	public const string OnlineDailyLimit = "booking.online_daily_limit";
	public const string OnlineSpotsLimit = "booking.online_spots_limit";
	public const string SpotNotOnline = "booking.spot_not_online";
	public const string NotAwaitingConfirmation = "booking.not_awaiting_confirmation";
	public const string CustomerAreaOnly = "booking.customer_area_only";
	public const string CancellationNotAllowed = "booking.cancellation_not_allowed";
	public const string ServiceNotFound = "booking.service_not_found";
	public const string ServiceCapacityExceeded = "booking.service_capacity_exceeded";
	public const string TableServiceNotFound = "booking.table_service_not_found";

	/// <summary>Servizio tavoli non prenotabile dal sito.</summary>
	public const string TableServiceNotOnline = "booking.table_service_not_online";

	/// <summary>La caparra dei tavoli si blocca sulla carta: non si può pagare con la tessera prepagata.</summary>
	public const string TableDepositNeedsCard = "booking.table_deposit_needs_card";
	public const string TableUnavailable = "booking.table_unavailable";
	public const string ServiceLineSpotMissing = "booking.service_spot_not_in_reservation";
	public const string ExportTooLarge = "booking.export_too_large";
}
