namespace Shared.Contracts.Audit;

/// <summary>Un codice azione del catalogo con la categoria in cui viene registrato.</summary>
public sealed record AuditActionDefinition(string Code, AuditCategory Category, string SourceModule);

/// <summary>
/// Catalogo dei codici azione del registro di audit, <c>&lt;modulo&gt;.&lt;azione_al_passato&gt;</c>. Un codice
/// rilasciato non si rinomina: il frontend lo traduce e ne sceglie l'icona. Ogni modulo aggiunge qui la sua classe
/// e le sue voci in <see cref="All"/>.
/// </summary>
public static class AuditActionCodes
{
	public static class Identity
	{
		public const string Module = "identity";

		/// <summary>Valori di <c>TargetType</c>: il tipo di oggetto su cui agisce l'azione.</summary>
		public static class Targets
		{
			public const string User = "user";
			public const string Customer = "customer";
			public const string ContractDocument = "contract_document";
		}

		public const string LoginSucceeded = "identity.login_succeeded";
		public const string LoginFailed = "identity.login_failed";
		public const string LoginLocked = "identity.login_locked";
		public const string LoginAppDenied = "identity.login_app_denied";
		public const string SecondFactorRequested = "identity.second_factor_requested";
		public const string SecondFactorFailed = "identity.second_factor_failed";
		public const string RefreshReuseDetected = "identity.refresh_reuse_detected";
		public const string Logout = "identity.logout";
		public const string PasswordResetRequested = "identity.password_reset_requested";
		public const string PasswordResetCompleted = "identity.password_reset_completed";
		public const string EmailVerified = "identity.email_verified";
		public const string LoginMethodLinked = "identity.login_method_linked";
		public const string PasswordChanged = "identity.password_changed";
		public const string AccountRegistered = "identity.account_registered";
		public const string AccountDeleted = "identity.account_deleted";
		public const string SessionRevoked = "identity.session_revoked";
		public const string UserCreated = "identity.user_created";
		public const string UserUpdated = "identity.user_updated";
		public const string UserDeleted = "identity.user_deleted";
		public const string SecuritySettingsChanged = "identity.security_settings_changed";
		public const string CustomerCreated = "identity.customer_created";
		public const string CustomerUpdated = "identity.customer_updated";
		public const string CustomerDeleted = "identity.customer_deleted";
		public const string CustomersExported = "identity.customers_exported";
		public const string SubscriptionChanged = "identity.subscription_changed";
		public const string LicensePlanSaved = "identity.license_plan_saved";
		public const string ContractUploaded = "identity.contract_uploaded";
		public const string ContractPublished = "identity.contract_published";
		public const string ContractAcceptanceChanged = "identity.contract_acceptance_changed";
		public const string OwnerCreated = "identity.owner_created";
		public const string OwnerUpdated = "identity.owner_updated";
		public const string ImpersonationStarted = "identity.impersonation_started";
		public const string ImpersonationSessionOpened = "identity.impersonation_session_opened";
		public const string ExternalTokenIssued = "identity.external_token_issued";
		public const string ExternalTokenDenied = "identity.external_token_denied";

		// Popup Account: conferma con la password attuale e con il codice al nuovo indirizzo, 2FA personale.
		public const string EmailCodeRequested = "identity.email_code_requested";
		public const string EmailCodeFailed = "identity.email_code_failed";
		public const string EmailChanged = "identity.email_changed";
		public const string TwoFactorEnabled = "identity.two_factor_enabled";
		public const string TwoFactorDisabled = "identity.two_factor_disabled";
		public const string CurrentPasswordFailed = "identity.current_password_failed";
		public const string CurrentPasswordLocked = "identity.current_password_locked";
	}

	public static class Catalog
	{
		public const string Module = "catalog";

		public static class Targets
		{
			public const string InventoryItem = "inventory_item";
			public const string Season = "season";
			public const string TariffPeriod = "tariff_period";
			public const string Sector = "sector";
			public const string Map = "map";
			public const string MapSpot = "map_spot";
			public const string Property = "property";
			public const string Service = "service";
			public const string AutomaticPrice = "automatic_price";
			public const string TableService = "table_service";
			public const string PriceList = "price_list";
			public const string ReducedSeason = "reduced_season";
			public const string Discount = "discount";
			public const string AgreementPartner = "agreement_partner";
			public const string AgreementPriceList = "agreement_price_list";
			public const string AgreementReport = "agreement_report";
			public const string Revenue = "revenue";
			public const string MapIcon = "map_icon";
			public const string BeachElement = "beach_element";
			public const string ServiceIcon = "service_icon";
			public const string Badge = "badge";
			public const string Region = "region";
			public const string Showcase = "showcase";
		}

		public const string InventoryItemCreated = "catalog.inventory_item_created";
		public const string InventoryItemUpdated = "catalog.inventory_item_updated";
		public const string InventoryItemDeleted = "catalog.inventory_item_deleted";
		public const string SeasonUpdated = "catalog.season_updated";
		public const string TariffPeriodCreated = "catalog.tariff_period_created";
		public const string TariffPeriodUpdated = "catalog.tariff_period_updated";
		public const string TariffPeriodDeleted = "catalog.tariff_period_deleted";
		public const string SectorCreated = "catalog.sector_created";
		public const string SectorUpdated = "catalog.sector_updated";
		public const string SectorDeleted = "catalog.sector_deleted";
		public const string MapSettingsUpdated = "catalog.map_settings_updated";
		public const string MapBackgroundUpdated = "catalog.map_background_updated";
		public const string MapIconsUpdated = "catalog.map_icons_updated";
		public const string MapSpotsCreated = "catalog.map_spots_created";
		public const string MapSpotUpdated = "catalog.map_spot_updated";
		public const string MapSpotsDeleted = "catalog.map_spots_deleted";
		public const string MapGridChanged = "catalog.map_grid_changed";
		public const string MapReset = "catalog.map_reset";
		public const string PropertyInfoUpdated = "catalog.property_info_updated";
		public const string PropertyAmenitiesUpdated = "catalog.property_amenities_updated";
		public const string PropertyPhotosUpdated = "catalog.property_photos_updated";
		public const string PropertyDocumentsUpdated = "catalog.property_documents_updated";
		public const string OnlineSettingsUpdated = "catalog.online_settings_updated";
		public const string ServiceOnlineSettingsUpdated = "catalog.service_online_settings_updated";
		public const string StayLimitsUpdated = "catalog.stay_limits_updated";
		public const string OnlineLegendUpdated = "catalog.online_legend_updated";
		public const string ServiceCreated = "catalog.service_created";
		public const string ServiceUpdated = "catalog.service_updated";
		public const string ServiceDeleted = "catalog.service_deleted";
		public const string AutomaticPriceCreated = "catalog.automatic_price_created";
		public const string AutomaticPriceUpdated = "catalog.automatic_price_updated";
		public const string AutomaticPriceDeleted = "catalog.automatic_price_deleted";
		public const string TableServiceCreated = "catalog.table_service_created";
		public const string TableServiceUpdated = "catalog.table_service_updated";
		public const string TableServiceDeleted = "catalog.table_service_deleted";
		public const string PriceListCreated = "catalog.price_list_created";
		public const string PriceListUpdated = "catalog.price_list_updated";
		public const string PriceListDeleted = "catalog.price_list_deleted";
		public const string PriceListDuplicated = "catalog.price_list_duplicated";
		public const string PriceListsImported = "catalog.price_lists_imported";
		public const string ReducedSeasonCreated = "catalog.reduced_season_created";
		public const string ReducedSeasonUpdated = "catalog.reduced_season_updated";
		public const string ReducedSeasonDeleted = "catalog.reduced_season_deleted";
		public const string DiscountCreated = "catalog.discount_created";
		public const string DiscountUpdated = "catalog.discount_updated";
		public const string DiscountDeleted = "catalog.discount_deleted";
		public const string AgreementPartnerCreated = "catalog.agreement_partner_created";
		public const string AgreementPartnerUpdated = "catalog.agreement_partner_updated";
		public const string AgreementPartnerDeleted = "catalog.agreement_partner_deleted";
		public const string AgreementPartnerDuplicated = "catalog.agreement_partner_duplicated";
		public const string AgreementPriceListCreated = "catalog.agreement_price_list_created";
		public const string AgreementPriceListUpdated = "catalog.agreement_price_list_updated";
		public const string AgreementPriceListDeleted = "catalog.agreement_price_list_deleted";
		public const string AgreementReportCancelled = "catalog.agreement_report_cancelled";
		public const string RevenueSettingsUpdated = "catalog.revenue_settings_updated";
		public const string SuggestedPricesComputed = "catalog.suggested_prices_computed";
		public const string SuggestedPricesApplied = "catalog.suggested_prices_applied";
		public const string RevenueWeightsUpdated = "catalog.revenue_weights_updated";
		public const string RevenueStandardPeriodsUpdated = "catalog.revenue_standard_periods_updated";
		public const string PlatformPropertyStatusChanged = "catalog.platform_property_status_changed";
		public const string PlatformPropertyTrashed = "catalog.platform_property_trashed";
		public const string PlatformPropertyRestored = "catalog.platform_property_restored";
		public const string PlatformPropertyPurged = "catalog.platform_property_purged";
		public const string PlatformPropertyShowcaseUpdated = "catalog.platform_property_showcase_updated";
		public const string PlatformMapIconSaved = "catalog.platform_map_icon_saved";
		public const string PlatformMapIconDeleted = "catalog.platform_map_icon_deleted";
		public const string PlatformBeachElementSaved = "catalog.platform_beach_element_saved";
		public const string PlatformBeachElementDeleted = "catalog.platform_beach_element_deleted";
		public const string PlatformServiceIconSaved = "catalog.platform_service_icon_saved";
		public const string PlatformBadgeSaved = "catalog.platform_badge_saved";
		public const string PlatformBadgeDeleted = "catalog.platform_badge_deleted";
		public const string PlatformRegionSaved = "catalog.platform_region_saved";
		public const string PlatformRegionDeleted = "catalog.platform_region_deleted";
		public const string PlatformShowcaseUpdated = "catalog.platform_showcase_updated";
		public const string ServiceDuplicated = "catalog.service_duplicated";
		public const string AutomaticPriceDuplicated = "catalog.automatic_price_duplicated";
		public const string TableServiceDuplicated = "catalog.table_service_duplicated";
	}

	public static class Booking
	{
		public const string Module = "booking";

		public static class Targets
		{
			public const string Reservation = "reservation";
			public const string SpotHold = "spot_hold";
			public const string Group = "group";
			public const string SharingSettings = "sharing_settings";
			public const string SharingCredit = "sharing_credit";
		}

		public const string ReservationCreated = "booking.reservation_created";
		public const string ReservationUpdated = "booking.reservation_updated";
		public const string ReservationMoved = "booking.reservation_moved";
		public const string ReservationPriceSet = "booking.reservation_price_set";
		public const string ReservationTrashed = "booking.reservation_trashed";
		public const string ReservationRestored = "booking.reservation_restored";
		public const string ReservationPurged = "booking.reservation_purged";
		public const string ReservationCheckedIn = "booking.reservation_checked_in";
		public const string ReservationCheckedOut = "booking.reservation_checked_out";
		public const string EntranceAdded = "booking.entrance_added";
		public const string EntranceRemoved = "booking.entrance_removed";
		public const string SpotHoldCreated = "booking.spot_hold_created";
		public const string SpotHoldRemoved = "booking.spot_hold_removed";
		public const string ReservationsCleanedUp = "booking.reservations_cleaned_up";
		public const string ReservationRenewed = "booking.reservation_renewed";
		public const string ReservationSplit = "booking.reservation_split";
		public const string ReservationsSwapped = "booking.reservations_swapped";
		public const string GroupCreated = "booking.group_created";
		public const string GroupRenamed = "booking.group_renamed";
		public const string GroupMembersChanged = "booking.group_members_changed";
		public const string GroupDeleted = "booking.group_deleted";
		public const string GroupPaymentRecorded = "booking.group_payment_recorded";
		public const string GroupPaymentLinkCreated = "booking.group_payment_link_created";
		public const string ReservationCancelledBySpotRemoval = "booking.reservation_cancelled_spot_removed";
		public const string ReservationRelinked = "booking.reservation_relinked";
		public const string AttachmentAdded = "booking.attachment_added";
		public const string AttachmentRemoved = "booking.attachment_removed";
		public const string ReservationExtraAdded = "booking.reservation_extra_added";
		public const string ReservationExtraUpdated = "booking.reservation_extra_updated";
		public const string ReservationExtraDeleted = "booking.reservation_extra_deleted";
		public const string OnlineConfirmed = "booking.online_confirmed";
		public const string OnlineRejected = "booking.online_rejected";
		public const string OnlineExpired = "booking.online_expired";
		public const string OnlinePaymentExpired = "booking.online_payment_expired";
		public const string CustomerCancelled = "booking.customer_cancelled";
		public const string DaysReleased = "booking.days_released";
		public const string DaysWithdrawn = "booking.days_withdrawn";
		public const string SharingSettingsUpdated = "booking.sharing_settings_updated";
		public const string SharingCreditAdjusted = "booking.sharing_credit_adjusted";
		public const string ReservationsExported = "booking.reservations_exported";
	}

	public static class Payment
	{
		public const string Module = "payment";

		public static class Targets
		{
			public const string LedgerEntry = "ledger_entry";
			public const string DueReminder = "due_reminder";
			public const string PrepaidCard = "prepaid_card";
			public const string Settings = "payment_settings";
			public const string StripeAccount = "stripe_account";
			public const string PaymentLink = "payment_link";
			public const string OnlinePayment = "online_payment";
		}

		public const string PaymentRecorded = "payment.payment_recorded";
		public const string PaymentVoided = "payment.payment_voided";
		public const string PaymentUpdated = "payment.payment_updated";
		public const string PaymentsRefunded = "payment.payments_refunded";
		public const string PaymentsTransferred = "payment.payments_transferred";
		public const string PaymentsDeletedWithReservation = "payment.payments_deleted_with_reservation";
		public const string TransactionsExported = "payment.transactions_exported";
		public const string ReminderCreated = "payment.reminder_created";
		public const string ReminderUpdated = "payment.reminder_updated";
		public const string ReminderDeleted = "payment.reminder_deleted";
		public const string PrepaidCardOpened = "payment.prepaid_card_opened";
		public const string PrepaidCardToppedUp = "payment.prepaid_card_topped_up";
		public const string PrepaidCardCharged = "payment.prepaid_card_charged";
		public const string PrepaidCardChargeReversed = "payment.prepaid_card_charge_reversed";
		public const string PrepaidCardDeleted = "payment.prepaid_card_deleted";
		public const string PrepaidCardSent = "payment.prepaid_card_sent";
		public const string SettingsSaved = "payment.settings_saved";
		public const string CommissionSettingsSaved = "payment.commission_settings_saved";
		public const string StripeAccountConnected = "payment.stripe_account_connected";
		public const string StripeAccountDisconnected = "payment.stripe_account_disconnected";
		public const string OnlinePaymentReceived = "payment.online_payment_received";
		public const string OnlinePaymentCaptured = "payment.online_payment_captured";
		public const string OnlinePaymentReleased = "payment.online_payment_released";
		public const string GuaranteeHoldFailed = "payment.guarantee_hold_failed";
		public const string PaymentRequested = "payment.payment_requested";
		public const string EntryRefunded = "payment.entry_refunded";
		public const string OnlineRefundFailed = "payment.online_refund_failed";
		public const string ExternalRefundImported = "payment.external_refund_imported";
		public const string PaymentLinkCreated = "payment.payment_link_created";
		public const string PaymentLinkResent = "payment.payment_link_resent";
		public const string PaymentLinksDeleted = "payment.payment_links_deleted";
		public const string PaymentLinkExpired = "payment.payment_link_expired";
		public const string DisputeOpened = "payment.dispute_opened";
		public const string DisputeClosed = "payment.dispute_closed";
		public const string DisputeRecoveryFailed = "payment.dispute_recovery_failed";
	}

	public static class Audit
	{
		public const string Module = "audit";

		public const string EntriesExported = "audit.entries_exported";
		public const string PlatformEntriesExported = "audit.platform_entries_exported";
	}

	public static IReadOnlyList<AuditActionDefinition> All { get; } =
	[
		Security(Identity.LoginSucceeded),
		Security(Identity.LoginFailed),
		Security(Identity.LoginLocked),
		Security(Identity.LoginAppDenied),
		Security(Identity.SecondFactorRequested),
		Security(Identity.SecondFactorFailed),
		Security(Identity.RefreshReuseDetected),
		Security(Identity.Logout),
		Security(Identity.PasswordResetRequested),
		Security(Identity.PasswordResetCompleted),
		Security(Identity.EmailVerified),
		Security(Identity.LoginMethodLinked),
		Security(Identity.PasswordChanged),
		Security(Identity.AccountRegistered),
		Security(Identity.AccountDeleted),
		Security(Identity.SessionRevoked),
		Security(Identity.UserCreated),
		Security(Identity.UserUpdated),
		Security(Identity.UserDeleted),
		Security(Identity.SecuritySettingsChanged),
		Security(Identity.ExternalTokenIssued),
		Security(Identity.ExternalTokenDenied),
		Security(Identity.EmailCodeRequested),
		Security(Identity.EmailCodeFailed),
		Security(Identity.EmailChanged),
		Security(Identity.TwoFactorEnabled),
		Security(Identity.TwoFactorDisabled),
		Security(Identity.CurrentPasswordFailed),
		Security(Identity.CurrentPasswordLocked),
		Operator(Identity.CustomerCreated),
		Operator(Identity.CustomerUpdated),
		Operator(Identity.CustomerDeleted),
		Operator(Identity.CustomersExported),
		Operator(Identity.ContractAcceptanceChanged),
		Platform(Identity.SubscriptionChanged),
		Platform(Identity.LicensePlanSaved),
		Platform(Identity.ContractUploaded),
		Platform(Identity.ContractPublished),
		Platform(Identity.OwnerCreated),
		Platform(Identity.OwnerUpdated),
		Platform(Identity.ImpersonationStarted),
		Platform(Identity.ImpersonationSessionOpened),
		new(Catalog.InventoryItemCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.InventoryItemUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.InventoryItemDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.SeasonUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TariffPeriodCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TariffPeriodUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TariffPeriodDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.SectorCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.SectorUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.SectorDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapSettingsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapBackgroundUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapIconsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapSpotsCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapSpotUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapSpotsDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapGridChanged, AuditCategory.Operator, Catalog.Module),
		new(Catalog.MapReset, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PropertyInfoUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PropertyAmenitiesUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PropertyPhotosUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PropertyDocumentsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.OnlineSettingsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ServiceOnlineSettingsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.StayLimitsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.OnlineLegendUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ServiceCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ServiceUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ServiceDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AutomaticPriceCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AutomaticPriceUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AutomaticPriceDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TableServiceCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TableServiceUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TableServiceDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PriceListCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PriceListUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PriceListDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PriceListDuplicated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PriceListsImported, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ReducedSeasonCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ReducedSeasonUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ReducedSeasonDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.DiscountCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.DiscountUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.DiscountDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPartnerCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPartnerUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPartnerDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPartnerDuplicated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPriceListCreated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPriceListUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementPriceListDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AgreementReportCancelled, AuditCategory.Operator, Catalog.Module),
		new(Catalog.RevenueSettingsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.SuggestedPricesComputed, AuditCategory.Operator, Catalog.Module),
		new(Catalog.SuggestedPricesApplied, AuditCategory.Operator, Catalog.Module),
		new(Catalog.RevenueWeightsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.RevenueStandardPeriodsUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformPropertyStatusChanged, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformPropertyTrashed, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformPropertyRestored, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformPropertyPurged, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformPropertyShowcaseUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformMapIconSaved, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformMapIconDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformBeachElementSaved, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformBeachElementDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformBadgeSaved, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformBadgeDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformRegionSaved, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformRegionDeleted, AuditCategory.Operator, Catalog.Module),
		new(Catalog.PlatformShowcaseUpdated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.ServiceDuplicated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.AutomaticPriceDuplicated, AuditCategory.Operator, Catalog.Module),
		new(Catalog.TableServiceDuplicated, AuditCategory.Operator, Catalog.Module),
		new(Booking.ReservationCreated, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationUpdated, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationMoved, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationPriceSet, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationTrashed, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationRestored, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationPurged, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationCheckedIn, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationCheckedOut, AuditCategory.Operator, Booking.Module),
		new(Booking.EntranceAdded, AuditCategory.Operator, Booking.Module),
		new(Booking.EntranceRemoved, AuditCategory.Operator, Booking.Module),
		new(Booking.SpotHoldCreated, AuditCategory.Operator, Booking.Module),
		new(Booking.SpotHoldRemoved, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationsCleanedUp, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationRenewed, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationSplit, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationsSwapped, AuditCategory.Operator, Booking.Module),
		new(Booking.GroupCreated, AuditCategory.Operator, Booking.Module),
		new(Booking.GroupRenamed, AuditCategory.Operator, Booking.Module),
		new(Booking.GroupMembersChanged, AuditCategory.Operator, Booking.Module),
		new(Booking.GroupDeleted, AuditCategory.Operator, Booking.Module),
		new(Booking.GroupPaymentRecorded, AuditCategory.Operator, Booking.Module),
		new(Booking.GroupPaymentLinkCreated, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationCancelledBySpotRemoval, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationRelinked, AuditCategory.Operator, Booking.Module),
		new(Booking.AttachmentAdded, AuditCategory.Operator, Booking.Module),
		new(Booking.AttachmentRemoved, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationExtraAdded, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationExtraUpdated, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationExtraDeleted, AuditCategory.Operator, Booking.Module),
		new(Booking.OnlineConfirmed, AuditCategory.Operator, Booking.Module),
		new(Booking.OnlineRejected, AuditCategory.Operator, Booking.Module),
		new(Booking.OnlineExpired, AuditCategory.Operator, Booking.Module),
		new(Booking.OnlinePaymentExpired, AuditCategory.Operator, Booking.Module),
		new(Booking.CustomerCancelled, AuditCategory.Operator, Booking.Module),
		new(Booking.DaysReleased, AuditCategory.Operator, Booking.Module),
		new(Booking.DaysWithdrawn, AuditCategory.Operator, Booking.Module),
		new(Booking.SharingSettingsUpdated, AuditCategory.Operator, Booking.Module),
		new(Booking.SharingCreditAdjusted, AuditCategory.Operator, Booking.Module),
		new(Booking.ReservationsExported, AuditCategory.Operator, Booking.Module),
		new(Payment.PaymentRecorded, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentVoided, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentsRefunded, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentsTransferred, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentUpdated, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentsDeletedWithReservation, AuditCategory.Operator, Payment.Module),
		new(Payment.TransactionsExported, AuditCategory.Operator, Payment.Module),
		new(Payment.ReminderCreated, AuditCategory.Operator, Payment.Module),
		new(Payment.ReminderUpdated, AuditCategory.Operator, Payment.Module),
		new(Payment.ReminderDeleted, AuditCategory.Operator, Payment.Module),
		new(Payment.PrepaidCardOpened, AuditCategory.Operator, Payment.Module),
		new(Payment.PrepaidCardToppedUp, AuditCategory.Operator, Payment.Module),
		new(Payment.PrepaidCardCharged, AuditCategory.Operator, Payment.Module),
		new(Payment.PrepaidCardChargeReversed, AuditCategory.Operator, Payment.Module),
		new(Payment.PrepaidCardDeleted, AuditCategory.Operator, Payment.Module),
		new(Payment.PrepaidCardSent, AuditCategory.Operator, Payment.Module),
		new(Payment.SettingsSaved, AuditCategory.Operator, Payment.Module),
		new(Payment.CommissionSettingsSaved, AuditCategory.Platform, Payment.Module),
		new(Payment.StripeAccountConnected, AuditCategory.Operator, Payment.Module),
		new(Payment.StripeAccountDisconnected, AuditCategory.Operator, Payment.Module),
		new(Payment.OnlinePaymentReceived, AuditCategory.Operator, Payment.Module),
		new(Payment.OnlinePaymentCaptured, AuditCategory.Operator, Payment.Module),
		new(Payment.OnlinePaymentReleased, AuditCategory.Operator, Payment.Module),
		new(Payment.GuaranteeHoldFailed, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentRequested, AuditCategory.Operator, Payment.Module),
		new(Payment.EntryRefunded, AuditCategory.Operator, Payment.Module),
		new(Payment.OnlineRefundFailed, AuditCategory.Operator, Payment.Module),
		new(Payment.ExternalRefundImported, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentLinkCreated, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentLinkResent, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentLinksDeleted, AuditCategory.Operator, Payment.Module),
		new(Payment.PaymentLinkExpired, AuditCategory.Operator, Payment.Module),
		new(Payment.DisputeOpened, AuditCategory.Platform, Payment.Module),
		new(Payment.DisputeClosed, AuditCategory.Platform, Payment.Module),
		new(Payment.DisputeRecoveryFailed, AuditCategory.Platform, Payment.Module),
		new(Audit.EntriesExported, AuditCategory.Operator, Audit.Module),
		new(Audit.PlatformEntriesExported, AuditCategory.Platform, Audit.Module),
	];

	private static AuditActionDefinition Security(string code) => new(code, AuditCategory.Security, Identity.Module);
	private static AuditActionDefinition Operator(string code) => new(code, AuditCategory.Operator, Identity.Module);
	private static AuditActionDefinition Platform(string code) => new(code, AuditCategory.Platform, Identity.Module);
}
