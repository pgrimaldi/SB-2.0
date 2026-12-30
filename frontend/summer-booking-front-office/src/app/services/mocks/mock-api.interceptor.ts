import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { HttpMethod } from '../../entities/enums/http-method';
import { entriesListMock } from './audit/audit.mock';
import { mapDayMock, mapReservationsMock, spotAvailabilityMock } from './booking/booking-map.mock';
import { cardServiceMock } from './booking/card-services.mock';
import { groupComboboxMock } from './booking/groups.mock';
import {
  bookingListMock,
  deleteReservationsMock,
  exportBookingListMock,
  renewReservationsMock,
} from './booking/reservations.mock';
import {
  attachmentsMock,
  checkInMock,
  createPaymentLinkMock,
  splitReservationMock,
  checkOutMock,
  entranceMock,
  extraMock,
  markPaidMock,
  paymentEntriesMock,
  paymentEntryMock,
  recordPaymentMock,
  reservationMock,
  quoteMock,
  deleteMoveMock,
  moveReservationMock,
  releaseDaysMock,
  repeatPlanMock,
  reservationPdfMock,
  createReservationMock,
  saveReservationMock,
  spotHistoryMock,
  withdrawReleasedDaysMock,
} from './booking/reservation-detail.mock';
import { loginMock, logoutMock, refreshMock } from './auth/auth.mock';
import { agreementPriceListComboboxMock } from './catalog/agreement-price-lists.mock';
import {
  automaticPriceListMock,
  automaticPriceGeneralInfoMock,
  automaticPricePricesValidityMock,
  automaticPriceServicesMock,
  updateAutomaticPriceGeneralMock,
  updateAutomaticPricePricesValidityMock,
  createAutomaticPriceMock,
  deleteAutomaticPriceImageMock,
  uploadAutomaticPriceImageMock,
  barServiceBookingOptionsMock,
  barServiceGeneralInfoMock,
  barServiceListMock,
  reservationBarServiceListMock,
  reservationHourlyServiceListMock,
  reservationStandardServiceListMock,
  barServicePricesMock,
  createBarServiceMock,
  updateBarServiceBookingMock,
  updateBarServiceGeneralMock,
  updateBarServicePricesMock,
  createStandardServiceMock,
  standardServiceBookingOptionsMock,
  standardServiceGeneralInfoMock,
  standardServicePricesMock,
  updateStandardServiceBookingMock,
  updateStandardServiceGeneralMock,
  updateStandardServicePricesMock,
  bathhouseConfigurationGeneralMock,
  bathhouseConfigurationMediaMock,
  addBathhousePhotoMock,
  deleteBathhouseDocumentMock,
  deleteBathhouseMainPhotoMock,
  deleteBathhousePhotoMock,
  uploadBathhouseDocumentMock,
  uploadBathhouseMainPhotoMock,
  deleteServiceImageMock,
  uploadServiceImageMock,
  bathhouseConfigurationServicesMock,
  lookupCountriesMock,
  deleteBarServiceItemsMock,
  deleteStandardServiceItemsMock,
  duplicateStandardServiceItemsMock,
  createHourlyServiceMock,
  hourlyServiceBookingOptionsMock,
  hourlyServiceGeneralInfoMock,
  hourlyServicePricesMock,
  updateHourlyServiceBookingMock,
  updateHourlyServiceGeneralMock,
  updateHourlyServicePricesMock,
  deleteHourlyServiceItemsMock,
  duplicateHourlyServiceItemsMock,
  deleteAutomaticPriceItemsMock,
  duplicateAutomaticPriceItemsMock,
  deleteTableServiceItemsMock,
  duplicateTableServiceItemsMock,
  createTableServiceMock,
  tableServiceAvailabilityBookingsMock,
  tableServiceGeneralInfoMock,
  updateTableServiceAvailabilityBookingsMock,
  updateTableServiceGeneralMock,
  duplicateBarServiceItemsMock,
  hourlyServiceListMock,
  saveBathhouseConfigurationGeneralMock,
  saveBathhouseConfigurationMediaMock,
  saveBathhouseConfigurationServicesMock,
  standardServiceListMock,
  tableServiceListMock,
  vatOptionsMock,
} from './catalog/catalog.mock';
import {
  beachElementsMock,
  deleteMapSpotMock,
  fillMapCellsMock,
  mapLayoutMock,
  mapSettingsMock,
  removeMapBackgroundMock,
  resetMapMock,
  updateMapSpotMock,
  updateMapBackgroundMock,
  updateMapConfigurationMock,
  uploadMapBackgroundMock,
  mapIconCatalogMock,
} from './catalog/map.mock';
import {
  addSectorMock,
  deleteSectorsMock,
  duplicateSectorsMock,
  sectorAreaComboboxMock,
  sectorComboboxMock,
  sectorListMock,
  updateSectorMock,
} from './catalog/sectors.mock';
import {
  onlineBookingOptionsMock,
  onlineServicesOptionsMock,
  updateOnlineBookingOptionsMock,
  updateOnlineServicesOptionsMock,
} from './catalog/online-settings.mock';
import {
  additionalItemListMock,
  createAdditionalItemMock,
  createPackageMock,
  deleteAdditionalItemsMock,
  deletePackageItemsMock,
  duplicateAdditionalItemsMock,
  duplicatePackageItemsMock,
  packageArticlesMock,
  additionalItemComboboxMock,
  packageComboboxMock,
  packageListMock,
  selectedAdditionalItemMock,
  selectedPackageMock,
  updateAdditionalItemMock,
  updatePackageMock,
} from './catalog/price-lists.mock';
import {
  affiliatedHotelComboboxMock,
  deleteSelectedItemMock,
  emptyTrashMock,
  existingBookingListMock,
  moveToTrashMock,
  restoreBookingItemMock,
  trashItemListMock,
} from './database/database.mock';
import {
  changePasswordMock,
  createUserMock,
  deleteUserMock,
  meMock,
  selectedUserMock,
  updateMeMock,
  updateUserMock,
  userComboboxMock,
  usersListMock,
} from './identity/identity.mock';
import {
  createSeasonPeriodMock,
  deleteSeasonPeriodMock,
  deleteSeasonRangesMock,
  saveSeasonDatesMock,
  seasonDatesMock,
  seasonPeriodListMock,
  updateSeasonPeriodMock,
} from './seasons/seasons.mock';
import { stripeInformationMock } from './payment/payment.mock';
import {
  createPrepaidCardMock,
  customerPrepaidCardMock,
  prepaidCardMock,
} from './payment/prepaid-cards.mock';
import { saveSharingSettingsMock, sharingSettingsMock } from './sharing/sharing.mock';
import {
  addVoucherItemMock,
  deleteVoucherItemsMock,
  discountCodeComboboxMock,
  discountComboboxMock,
  duplicateVoucherItemsMock,
  selectedVoucherItemMock,
  updateVoucherItemMock,
  voucherListMock,
} from './vouchers/vouchers.mock';
import {
  emailConfigurationMock,
  saveEmailConfigurationMock,
  sendTestEmailMock,
} from './notification/notification.mock';
import {
  addSummaryTemplateMock,
  deleteSummaryTemplateMock,
  setDefaultSummaryTemplateMock,
  summaryTemplateComboboxMock,
  summaryTemplatesMock,
  updateSummaryTemplateMock,
} from './notification/summary-templates.mock';
import { contactSupportMock, supportInfoMock } from './notification/support.mock';
import {
  addPrinterMock,
  deletePrinterMock,
  downloadGuideElectronicReceiptMock,
  electronicReceiptActivationMock,
  electronicReceiptMock,
  printerListMock,
  saveElectronicReceiptAccountMock,
  setPrinterIsActiveMock,
} from './taxation/taxation.mock';
import {
  warehouseAddMock,
  articleComboboxMock,
  deleteArticlesMock,
  inventoryArticlesMock,
  inventoryItemsListMock,
  warehouseDuplicateMock,
  selectedArticleMock,
  updateArticleMock,
  warehouseMock,
} from './warehouse/warehouse.mock';

/** The tariff periods of the current or of the next season, with a period key or the bulk delete of ranges. */
const TARIFF_PERIODS_URL =
  /^\/catalog\/(next-season\/)?tariff-periods(?:\/(\d+)|\/(bulk-delete-ranges))?$/;

/** The sectors: the add, one sector by id, or the bulk delete and duplicate. */
const SECTORS_URL = /^\/catalog\/sectors(?:\/(bulk-delete|bulk-duplicate)|\/([^/]+))?$/;
const MAP_SPOT_URL = /^\/catalog\/map\/spots\/([^/]+)$/;
const RESERVATION_URL = /^\/booking\/reservations\/([^/]+)$/;
const RESERVATION_PDF_URL = /^\/booking\/reservations\/([^/]+)\/pdf$/;
const RESERVATION_CHECK_URL = /^\/booking\/reservations\/([^/]+)\/(check-in|check-out)$/;
const RESERVATION_PAID_URL = /^\/booking\/reservations\/([^/]+)\/mark-paid$/;
const RESERVATION_PAYMENTS_URL = /^\/booking\/reservations\/([^/]+)\/payments$/;
const RESERVATION_CARD_SERVICES_URL =
  /^\/booking\/reservations\/([^/]+)\/card-services(?:\/([^/]+))?$/;
const RESERVATION_EXTRAS_URL = /^\/booking\/reservations\/([^/]+)\/extras(?:\/([^/]+))?$/;
const RESERVATION_SPLIT_URL = /^\/booking\/reservations\/([^/]+)\/split$/;
const RESERVATION_ENTRANCE_URL = /^\/booking\/reservations\/([^/]+)\/entrances$/;
const RESERVATION_MOVE_URL = /^\/booking\/reservations\/([^/]+)\/move$/;
const RESERVATION_MOVES_URL = /^\/booking\/reservations\/([^/]+)\/moves\/([^/]+)$/;
const RELEASED_DAYS_URL = /^\/booking\/reservations\/([^/]+)\/released-days(\/withdraw)?$/;
const PAYMENT_ENTRIES_URL = /^\/payment\/reservations\/([^/]+)\/entries$/;
const RESERVATION_ATTACHMENTS_URL = /^\/booking\/reservations\/([^/]+)\/attachments(?:\/([^/]+))?$/;
const PAYMENT_ENTRY_URL = /^\/payment\/entries\/([^/]+)$/;
const CUSTOMER_PREPAID_CARD_URL = /^\/payment\/prepaid-cards\/by-customer\/([^/]+)$/;
const PREPAID_CARD_URL = /^\/payment\/prepaid-cards\/([^/]+)(?:\/(top-ups|send))?$/;
const PAYMENT_LINKS_URL = /^\/payment\/reservations\/([^/]+)\/payment-links$/;
const INVENTORY_ITEM_URL = /^\/catalog\/inventory-items\/([^/]+)$/;
const EDIT_WAREHOUSE_ITEM_URL = /^\/catalog\/inventory-items\/edit-warehouse-item\/([^/]+)$/;

/** Answers the mocked endpoints; included only in builds with mocks (see `mock-interceptors.ts`). */
export const mockApiInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/auth/login`
  ) {
    return loginMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/auth/refresh`
  ) {
    return refreshMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/auth/logout`
  ) {
    return logoutMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/identity/me`
  ) {
    return meMock(request);
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/identity/me`
  ) {
    return updateMeMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/me/password`
  ) {
    return changePasswordMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/property-users/users-list`
  ) {
    return usersListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/property-users/create-user`
  ) {
    return createUserMock(request);
  }

  if (
    request.method === HttpMethod.Delete &&
    request.url.startsWith(`${environment.apiBaseUrl}/identity/property-users/`)
  ) {
    return deleteUserMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/identity/property-users/get-selected-user`
  ) {
    return selectedUserMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/property-users/update-user`
  ) {
    return updateUserMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/audit/entries-list`
  ) {
    return entriesListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/identity/property-users/user-combobox`
  ) {
    return userComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-items/warehouse-list`
  ) {
    return warehouseMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-items/inventory-items-list`
  ) {
    return inventoryItemsListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-items/article-combobox`
  ) {
    return articleComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-items/add-warehouse-item`
  ) {
    return warehouseAddMock(request);
  }

  const inventoryItem = request.url.startsWith(environment.apiBaseUrl)
    ? INVENTORY_ITEM_URL.exec(request.url.slice(environment.apiBaseUrl.length))
    : null;
  if (inventoryItem && request.method === HttpMethod.Get) {
    return selectedArticleMock(request, decodeURIComponent(inventoryItem[1]));
  }
  const editedItem = request.url.startsWith(environment.apiBaseUrl)
    ? EDIT_WAREHOUSE_ITEM_URL.exec(request.url.slice(environment.apiBaseUrl.length))
    : null;
  if (editedItem && request.method === HttpMethod.Put) {
    return updateArticleMock(request, decodeURIComponent(editedItem[1]));
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-items/delete-warehouse-item`
  ) {
    return deleteArticlesMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-items/duplicate-warehouse-item`
  ) {
    return warehouseDuplicateMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/notification/email-configuration`
  ) {
    return emailConfigurationMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/notification/save-email-configuration`
  ) {
    return saveEmailConfigurationMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/notification/send-test-email`
  ) {
    return sendTestEmailMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/notification/templates/summary-template-combobox`
  ) {
    return summaryTemplateComboboxMock(request);
  }

  if (request.url === `${environment.apiBaseUrl}/notification/templates/summary-templates`) {
    if (request.method === HttpMethod.Get) {
      return summaryTemplatesMock(request);
    }
    if (request.method === HttpMethod.Post) {
      return addSummaryTemplateMock(request);
    }
  }

  if (
    request.url.startsWith(`${environment.apiBaseUrl}/notification/templates/summary-templates/`)
  ) {
    if (request.method === HttpMethod.Put) {
      return updateSummaryTemplateMock(request);
    }
    if (request.method === HttpMethod.Delete) {
      return deleteSummaryTemplateMock(request);
    }
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/notification/templates/default-summary-template`
  ) {
    return setDefaultSummaryTemplateMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/notification/support/info`
  ) {
    return supportInfoMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/notification/support/contact`
  ) {
    return contactSupportMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/payment/get-stripe-information`
  ) {
    return stripeInformationMock(request);
  }

  if (request.url === `${environment.apiBaseUrl}/catalog/online-settings`) {
    if (request.method === HttpMethod.Get) {
      return onlineBookingOptionsMock(request);
    }
    if (request.method === HttpMethod.Put) {
      return updateOnlineBookingOptionsMock(request);
    }
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/map/icon-catalog`
  ) {
    return mapIconCatalogMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/online-settings/services`
  ) {
    return onlineServicesOptionsMock(request);
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/catalog/online-settings/services`
  ) {
    return updateOnlineServicesOptionsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiscalprint/printers/printer-list`
  ) {
    return printerListMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/fiskaly/electronic-receipt`
  ) {
    return electronicReceiptMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiscalprint/printers/set-is-active`
  ) {
    return setPrinterIsActiveMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiskaly/electronic-receipt-activation`
  ) {
    return electronicReceiptActivationMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiskaly/save-electronic-receipt-account`
  ) {
    return saveElectronicReceiptAccountMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiscalprint/printers/add-printer`
  ) {
    return addPrinterMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiscalprint/printers/delete-printer`
  ) {
    return deletePrinterMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/fiskaly/download-guide-electronic-receipt`
  ) {
    return downloadGuideElectronicReceiptMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations/reservation-list`
  ) {
    return existingBookingListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations/booking-list`
  ) {
    return bookingListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations/export-booking-list`
  ) {
    return exportBookingListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/groups/group-combobox`
  ) {
    return groupComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/agreement-partners/agreement-partner-combobox`
  ) {
    return affiliatedHotelComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/cleanup/move-to-trash`
  ) {
    return moveToTrashMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations/bulk-delete`
  ) {
    return deleteReservationsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations/renew`
  ) {
    return renewReservationsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/trash/trash-list`
  ) {
    return trashItemListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/trash/empty`
  ) {
    return emptyTrashMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/trash/restore`
  ) {
    return restoreBookingItemMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/trash/purge`
  ) {
    return deleteSelectedItemMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/season`
  ) {
    return seasonDatesMock(request);
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/catalog/season`
  ) {
    return saveSeasonDatesMock(request);
  }

  const tariffPeriods = request.url.startsWith(environment.apiBaseUrl)
    ? TARIFF_PERIODS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
    : null;
  if (tariffPeriods) {
    const [, nextSeason, key, bulkDeleteRanges] = tariffPeriods;
    const isNextSeason = nextSeason !== undefined;
    if (request.method === HttpMethod.Get && key === undefined && bulkDeleteRanges === undefined) {
      return seasonPeriodListMock(request, isNextSeason);
    }
    if (request.method === HttpMethod.Put && key !== undefined) {
      return updateSeasonPeriodMock(request, isNextSeason, Number(key));
    }
    if (request.method === HttpMethod.Delete && key !== undefined) {
      return deleteSeasonPeriodMock(request, isNextSeason, Number(key));
    }
    if (request.method === HttpMethod.Post && key === undefined && bulkDeleteRanges === undefined) {
      return createSeasonPeriodMock(request, isNextSeason);
    }
    if (request.method === HttpMethod.Post && bulkDeleteRanges !== undefined) {
      return deleteSeasonRangesMock(request, isNextSeason);
    }
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/booking/sharing/settings`
  ) {
    return sharingSettingsMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/booking/map`
  ) {
    return mapDayMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/booking/map/reservations`
  ) {
    return mapReservationsMock(request);
  }
  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/booking/availability`
  ) {
    return spotAvailabilityMock(request);
  }
  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/booking/reservations`
  ) {
    return spotHistoryMock(request);
  }
  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations/repeat-plan`
  ) {
    return repeatPlanMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/booking/reservations`
  ) {
    return createReservationMock(request);
  }

  const reservation =
    request.method === HttpMethod.Get && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (reservation) {
    return reservationMock(request, decodeURIComponent(reservation[1]));
  }
  const printedReservation =
    request.method === HttpMethod.Get && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_PDF_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (printedReservation) {
    return reservationPdfMock(request, decodeURIComponent(printedReservation[1]));
  }
  const checkedReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_CHECK_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (checkedReservation) {
    const idReservation = decodeURIComponent(checkedReservation[1]);
    return checkedReservation[2] === 'check-in'
      ? checkInMock(request, idReservation)
      : checkOutMock(request, idReservation);
  }
  const paidReservation =
    (request.method === HttpMethod.Post || request.method === HttpMethod.Delete) &&
    request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_PAID_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (paidReservation) {
    return markPaidMock(request, decodeURIComponent(paidReservation[1]));
  }
  const paymentReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_PAYMENTS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (paymentReservation) {
    return recordPaymentMock(request, decodeURIComponent(paymentReservation[1]));
  }
  const extraReservation =
    request.method !== HttpMethod.Get && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_EXTRAS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (extraReservation) {
    const [, idReservation, idExtra] = extraReservation;
    return extraMock(
      request,
      decodeURIComponent(idReservation),
      idExtra === undefined ? null : decodeURIComponent(idExtra),
    );
  }
  const cardServiceReservation =
    (request.method === HttpMethod.Post || request.method === HttpMethod.Delete) &&
    request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_CARD_SERVICES_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (cardServiceReservation) {
    const [, idReservation, idService] = cardServiceReservation;
    return cardServiceMock(
      request,
      decodeURIComponent(idReservation),
      idService === undefined ? null : decodeURIComponent(idService),
    );
  }
  const attachmentReservation = request.url.startsWith(environment.apiBaseUrl)
    ? RESERVATION_ATTACHMENTS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
    : null;
  if (attachmentReservation) {
    const [, idReservation, idAttachment] = attachmentReservation;
    return attachmentsMock(
      request,
      decodeURIComponent(idReservation),
      idAttachment === undefined ? null : decodeURIComponent(idAttachment),
    );
  }
  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/payment/prepaid-cards`
  ) {
    return createPrepaidCardMock(request);
  }
  const customerCard =
    request.method === HttpMethod.Get && request.url.startsWith(environment.apiBaseUrl)
      ? CUSTOMER_PREPAID_CARD_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (customerCard) {
    return customerPrepaidCardMock(request, decodeURIComponent(customerCard[1]));
  }
  const prepaidCard =
    request.method !== HttpMethod.Get && request.url.startsWith(environment.apiBaseUrl)
      ? PREPAID_CARD_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (prepaidCard) {
    const [, idCard, action = null] = prepaidCard;
    return prepaidCardMock(request, decodeURIComponent(idCard), action);
  }
  const splitReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_SPLIT_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (splitReservation) {
    return splitReservationMock(request, decodeURIComponent(splitReservation[1]));
  }
  const enteredReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_ENTRANCE_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (enteredReservation) {
    return entranceMock(request, decodeURIComponent(enteredReservation[1]));
  }
  const movedReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_MOVE_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (movedReservation) {
    return moveReservationMock(request, decodeURIComponent(movedReservation[1]));
  }
  const deletedMove =
    request.method === HttpMethod.Delete && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_MOVES_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (deletedMove) {
    return deleteMoveMock(
      request,
      decodeURIComponent(deletedMove[1]),
      decodeURIComponent(deletedMove[2]),
    );
  }
  const releasedReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? RELEASED_DAYS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (releasedReservation) {
    const idReservation = decodeURIComponent(releasedReservation[1]);
    return releasedReservation[2]
      ? withdrawReleasedDaysMock(request, idReservation)
      : releaseDaysMock(request, idReservation);
  }
  const savedReservation =
    request.method === HttpMethod.Put && request.url.startsWith(environment.apiBaseUrl)
      ? RESERVATION_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (savedReservation) {
    return saveReservationMock(request, decodeURIComponent(savedReservation[1]));
  }
  const linkedReservation =
    request.method === HttpMethod.Post && request.url.startsWith(environment.apiBaseUrl)
      ? PAYMENT_LINKS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (linkedReservation) {
    return createPaymentLinkMock(request, decodeURIComponent(linkedReservation[1]));
  }
  const paymentEntries =
    request.method === HttpMethod.Get && request.url.startsWith(environment.apiBaseUrl)
      ? PAYMENT_ENTRIES_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (paymentEntries) {
    return paymentEntriesMock(request, decodeURIComponent(paymentEntries[1]));
  }
  const paymentEntry =
    (request.method === HttpMethod.Put || request.method === HttpMethod.Delete) &&
    request.url.startsWith(environment.apiBaseUrl)
      ? PAYMENT_ENTRY_URL.exec(request.url.slice(environment.apiBaseUrl.length))
      : null;
  if (paymentEntry) {
    return paymentEntryMock(request, decodeURIComponent(paymentEntry[1]));
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/booking/sharing/settings`
  ) {
    return saveSharingSettingsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/voucher-list`
  ) {
    return voucherListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/discount-combobox`
  ) {
    return discountComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/discount-code-combobox`
  ) {
    return discountCodeComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/delete-voucher-item`
  ) {
    return deleteVoucherItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/duplicate-voucher-item`
  ) {
    return duplicateVoucherItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/add-voucher-item`
  ) {
    return addVoucherItemMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/update-voucher-item`
  ) {
    return updateVoucherItemMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/discounts/get-selected-item`
  ) {
    return selectedVoucherItemMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/lookups/countries`
  ) {
    return lookupCountriesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/lookups/vat-options`
  ) {
    return vatOptionsMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/property-info/bathhouse-configuration-general`
  ) {
    return bathhouseConfigurationGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/property-info/bathhouse-configuration-services`
  ) {
    return bathhouseConfigurationServicesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/property-info/bathhouse-configuration-media`
  ) {
    return bathhouseConfigurationMediaMock(request);
  }

  if (request.url === `${environment.apiBaseUrl}/catalog/property-info/main-photo`) {
    if (request.method === HttpMethod.Post) {
      return uploadBathhouseMainPhotoMock(request);
    }
    if (request.method === HttpMethod.Delete) {
      return deleteBathhouseMainPhotoMock(request);
    }
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/property-info/photos`
  ) {
    return addBathhousePhotoMock(request);
  }

  if (
    request.method === HttpMethod.Delete &&
    request.url.startsWith(`${environment.apiBaseUrl}/catalog/property-info/photos/`)
  ) {
    return deleteBathhousePhotoMock(request);
  }

  if (request.url.startsWith(`${environment.apiBaseUrl}/catalog/property-info/documents/`)) {
    if (request.method === HttpMethod.Post) {
      return uploadBathhouseDocumentMock(request);
    }
    if (request.method === HttpMethod.Delete) {
      return deleteBathhouseDocumentMock(request);
    }
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/property-info/save-bathhouse-configuration-general`
  ) {
    return saveBathhouseConfigurationGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/property-info/save-bathhouse-configuration-services`
  ) {
    return saveBathhouseConfigurationServicesMock(request);
  }
  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/property-info/save-bathhouse-configuration-media`
  ) {
    return saveBathhouseConfigurationMediaMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/bar-service-list`
  ) {
    return barServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/reservation-bar-service-list`
  ) {
    return reservationBarServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/reservation-standard-service-list`
  ) {
    return reservationStandardServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/reservation-hourly-service-list`
  ) {
    return reservationHourlyServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/create-bar-service`
  ) {
    return createBarServiceMock(request);
  }

  if (
    request.url.startsWith(`${environment.apiBaseUrl}/catalog/services/`) &&
    request.url.endsWith('/image')
  ) {
    if (request.method === HttpMethod.Post) {
      return uploadServiceImageMock(request);
    }
    if (request.method === HttpMethod.Delete) {
      return deleteServiceImageMock(request);
    }
  }

  if (
    request.url.startsWith(`${environment.apiBaseUrl}/catalog/automatic-prices/`) &&
    request.url.endsWith('/image')
  ) {
    if (request.method === HttpMethod.Post) {
      return uploadAutomaticPriceImageMock(request);
    }
    if (request.method === HttpMethod.Delete) {
      return deleteAutomaticPriceImageMock(request);
    }
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-bar-service-general-info`
  ) {
    return barServiceGeneralInfoMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-bar-service-prices`
  ) {
    return barServicePricesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-bar-service-booking-options`
  ) {
    return barServiceBookingOptionsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-bar-service-general`
  ) {
    return updateBarServiceGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-bar-service-prices`
  ) {
    return updateBarServicePricesMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-bar-service-booking`
  ) {
    return updateBarServiceBookingMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/delete-bar-service-item`
  ) {
    return deleteBarServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/duplicate-bar-service-item`
  ) {
    return duplicateBarServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/standard-service-list`
  ) {
    return standardServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/create-standard-service`
  ) {
    return createStandardServiceMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-standard-service-general-info`
  ) {
    return standardServiceGeneralInfoMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-standard-service-prices`
  ) {
    return standardServicePricesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/services/get-standard-service-booking-options`
  ) {
    return standardServiceBookingOptionsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-standard-service-general`
  ) {
    return updateStandardServiceGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-standard-service-prices`
  ) {
    return updateStandardServicePricesMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-standard-service-booking`
  ) {
    return updateStandardServiceBookingMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/delete-standard-service-item`
  ) {
    return deleteStandardServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/duplicate-standard-service-item`
  ) {
    return duplicateStandardServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/hourly-service-list`
  ) {
    return hourlyServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/create-hourly-service`
  ) {
    return createHourlyServiceMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-hourly-service-general-info`
  ) {
    return hourlyServiceGeneralInfoMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-hourly-service-prices`
  ) {
    return hourlyServicePricesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/services/get-hourly-service-booking-options`
  ) {
    return hourlyServiceBookingOptionsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-hourly-service-general`
  ) {
    return updateHourlyServiceGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-hourly-service-prices`
  ) {
    return updateHourlyServicePricesMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/update-hourly-service-booking`
  ) {
    return updateHourlyServiceBookingMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/delete-hourly-service-item`
  ) {
    return deleteHourlyServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/services/duplicate-hourly-service-item`
  ) {
    return duplicateHourlyServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/automatic-prices/automatic-price-list`
  ) {
    return automaticPriceListMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/automatic-prices/get-automatic-price-services`
  ) {
    return automaticPriceServicesMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/automatic-prices/create-automatic-price`
  ) {
    return createAutomaticPriceMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/automatic-prices/get-automatic-price-general-info`
  ) {
    return automaticPriceGeneralInfoMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/automatic-prices/get-automatic-price-prices-validity`
  ) {
    return automaticPricePricesValidityMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/automatic-prices/update-automatic-price-general`
  ) {
    return updateAutomaticPriceGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/automatic-prices/update-automatic-price-prices-validity`
  ) {
    return updateAutomaticPricePricesValidityMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/automatic-prices/delete-automatic-price-item`
  ) {
    return deleteAutomaticPriceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/automatic-prices/duplicate-automatic-price-item`
  ) {
    return duplicateAutomaticPriceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/table-services/table-service-list`
  ) {
    return tableServiceListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/table-services/delete-table-service-item`
  ) {
    return deleteTableServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/table-services/duplicate-table-service-item`
  ) {
    return duplicateTableServiceItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/table-services/create-table-service`
  ) {
    return createTableServiceMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/table-services/get-table-service-general-info`
  ) {
    return tableServiceGeneralInfoMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/table-services/get-table-service-availability-bookings`
  ) {
    return tableServiceAvailabilityBookingsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/table-services/update-table-service-general`
  ) {
    return updateTableServiceGeneralMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/table-services/update-table-service-availability-bookings`
  ) {
    return updateTableServiceAvailabilityBookingsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/sectors/sectors-list`
  ) {
    return sectorListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/sectors/sector-combobox`
  ) {
    return sectorComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/sectors/sector-area-combobox`
  ) {
    return sectorAreaComboboxMock(request);
  }

  const sectors = request.url.startsWith(environment.apiBaseUrl)
    ? SECTORS_URL.exec(request.url.slice(environment.apiBaseUrl.length))
    : null;
  if (sectors) {
    const [, bulk, idSector] = sectors;
    if (request.method === HttpMethod.Post && bulk === undefined && idSector === undefined) {
      return addSectorMock(request);
    }
    if (request.method === HttpMethod.Put && idSector !== undefined) {
      return updateSectorMock(request, decodeURIComponent(idSector));
    }
    if (request.method === HttpMethod.Post && bulk === 'bulk-delete') {
      return deleteSectorsMock(request);
    }
    if (request.method === HttpMethod.Post && bulk === 'bulk-duplicate') {
      return duplicateSectorsMock(request);
    }
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/packages-list`
  ) {
    return packageListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/delete-package-item`
  ) {
    return deletePackageItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/duplicate-package-item`
  ) {
    return duplicatePackageItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/price-lists/additional-services-articles-list`
  ) {
    return additionalItemListMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/price-lists/delete-additional-services-article-item`
  ) {
    return deleteAdditionalItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/price-lists/duplicate-additional-services-article-item`
  ) {
    return duplicateAdditionalItemsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/quotes`
  ) {
    return quoteMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/package-combobox`
  ) {
    return packageComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/additional-item-combobox`
  ) {
    return additionalItemComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/agreement-partners/agreement-price-list-combobox`
  ) {
    return agreementPriceListComboboxMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/price-lists/create-additional-services-article-item`
  ) {
    return createAdditionalItemMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/price-lists/get-additional-services-article-item`
  ) {
    return selectedAdditionalItemMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url ===
      `${environment.apiBaseUrl}/catalog/price-lists/update-additional-services-article-item`
  ) {
    return updateAdditionalItemMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/create-package`
  ) {
    return createPackageMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/update-package`
  ) {
    return updatePackageMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/get-package-articles`
  ) {
    return packageArticlesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/price-lists/get-package`
  ) {
    return selectedPackageMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/inventory-articles`
  ) {
    return inventoryArticlesMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/map/beach-elements`
  ) {
    return beachElementsMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/map`
  ) {
    return mapLayoutMock(request);
  }

  if (
    request.method === HttpMethod.Get &&
    request.url === `${environment.apiBaseUrl}/catalog/map/settings`
  ) {
    return mapSettingsMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/map/background`
  ) {
    return uploadMapBackgroundMock(request);
  }

  if (
    request.method === HttpMethod.Delete &&
    request.url === `${environment.apiBaseUrl}/catalog/map/background`
  ) {
    return removeMapBackgroundMock(request);
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/catalog/map/update-background`
  ) {
    return updateMapBackgroundMock(request);
  }

  if (
    request.method === HttpMethod.Put &&
    request.url === `${environment.apiBaseUrl}/catalog/map/update-configuration`
  ) {
    return updateMapConfigurationMock(request);
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/map/spots`
  ) {
    return fillMapCellsMock(request);
  }

  const mapSpot = request.url.startsWith(environment.apiBaseUrl)
    ? MAP_SPOT_URL.exec(request.url.slice(environment.apiBaseUrl.length))
    : null;
  if (mapSpot && request.method === HttpMethod.Put) {
    return updateMapSpotMock(request, decodeURIComponent(mapSpot[1]));
  }
  if (mapSpot && request.method === HttpMethod.Delete) {
    return deleteMapSpotMock(request, decodeURIComponent(mapSpot[1]));
  }

  if (
    request.method === HttpMethod.Post &&
    request.url === `${environment.apiBaseUrl}/catalog/map/reset`
  ) {
    return resetMapMock(request);
  }

  return next(request);
};
