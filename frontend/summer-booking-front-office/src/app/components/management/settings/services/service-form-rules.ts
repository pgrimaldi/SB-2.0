import {
  MAX_LENGTH,
  PathKind,
  SchemaPath,
  SchemaPathRules,
  SchemaPathTree,
  ValidationError,
  applyEach,
  applyWhen,
  max,
  metadata,
  min,
  required,
  validate,
} from '@angular/forms/signals';
import { ComboboxItem } from '../../../../entities/combobox/combobox-item';
import { AutomaticPriceAddItemRequest } from '../../../../entities/settings/services/automatic-price-add-item-request';
import { AutomaticPriceServices } from '../../../../entities/settings/services/automatic-price-services';
import { HourlyServiceAddItemRequest } from '../../../../entities/settings/services/hourly-service-add-item-request';
import { HourlyServiceDraft } from '../../../../entities/settings/services/hourly-service-draft';
import {
  MAX_CUSTOM_TIME_SLOT_MINUTES,
  ServiceAvailabilityOption,
} from '../../../../entities/settings/services/service-availability-option';
import { ServiceAvailabilityOptionDraft } from '../../../../entities/settings/services/service-availability-option-draft';
import {
  MAX_SERVICE_BOOKING_QUANTITY,
  ServiceBookingOption,
} from '../../../../entities/settings/services/service-booking-option';
import { MAX_SERVICE_PRICE } from '../../../../entities/settings/services/service-price';
import { ServiceTimeSlot } from '../../../../entities/enums/service-time-slot';
import { TableServiceAvailabilityMode } from '../../../../entities/enums/table-service-availability-mode';
import { TableServiceBookingPayment } from '../../../../entities/enums/table-service-booking-payment';
import { TableServiceAddItemRequest } from '../../../../entities/settings/services/table-service-add-item-request';
import {
  MAX_SEAT_PER_TABLE_QUANTITY,
  MAX_TABLE_QUANTITY,
  MAX_TOTAL_SEAT_QUANTITY,
} from '../../../../entities/settings/services/table-service-table-group';
import { ServiceTranslation } from '../../../../entities/settings/services/service-translation';
import {
  MAX_SERVICE_VARIANT_NAME_LENGTH,
  ServiceVariant,
} from '../../../../entities/settings/services/service-variant';
import { onlyFieldsOf } from '../../../../services/api/only-fields-of';
import { comparableJson, sameTextIgnoringCase } from '../../../shared/forms/text-comparison';
import {
  MAX_LENGTH_KIND,
  MIN_ITEMS_KIND,
  MaxLengthError,
  MinItemsError,
  greaterThan,
  minItems,
  requiredText,
  timeRange,
} from '../../../shared/forms/validators';

export const TRANSLATION_NAME_MISSING_KIND = 'services.translation.name_missing';

export interface MissingTranslatedNameError extends ValidationError {
  readonly kind: typeof TRANSLATION_NAME_MISSING_KIND;
}

export const AVAILABILITY_VAT_MISSING_KIND = 'services.availability.vat_missing';

export interface MissingVatError extends ValidationError {
  readonly kind: typeof AVAILABILITY_VAT_MISSING_KIND;
}

/** What an hourly service has besides its form, for the VAT that has to be written. */
export interface HourlyServiceVat {
  /** Already saved without VAT: it can stay so. */
  canLackVat: boolean;
  /** Of the periods the form does not show. */
  hiddenAvailabilities: readonly ServiceAvailabilityOptionDraft[];
  /** Without them only the backend knows whether every availability has its VAT. */
  areBookingOptionsRead: boolean;
}

export const TABLES_SEATS_TAKEN_KIND = 'services.tables.seats_taken';

export interface SeatsTakenError extends ValidationError {
  readonly kind: typeof TABLES_SEATS_TAKEN_KIND;
}

/** A percentage saved before: Booking takes the deposit only as an amount. */
export const TABLES_DEPOSIT_IN_EURO_KIND = 'services.tables.deposit_in_euro';

export interface DepositInEuroError extends ValidationError {
  readonly kind: typeof TABLES_DEPOSIT_IN_EURO_KIND;
}

/** Another language as the backend wants it: where there is a description there is the name too. */
export function otherTranslationRules(translation: SchemaPathTree<ServiceTranslation>): void {
  applyWhen(
    translation,
    ({ valueOf }) => !!valueOf(translation.description)?.trim(),
    (described) => requiredText(described.serviceName),
  );
  validate(translation.description, ({ value, valueOf }): MissingTranslatedNameError | undefined =>
    value()?.trim() && !valueOf(translation.serviceName)?.trim()
      ? { kind: TRANSLATION_NAME_MISSING_KIND }
      : undefined,
  );
}

export const VARIANT_NAME_TAKEN_KIND = 'services.variant.name_taken';

export interface VariantNameTakenError extends ValidationError {
  readonly kind: typeof VARIANT_NAME_TAKEN_KIND;
}

/**
 * A variant as the backend wants it: name and price, always. Booking finds the chosen variant by its
 * name, spaces at the sides and case aside: a name already used by an earlier variant is an error.
 */
export function serviceVariantRules<TPathKind extends PathKind>(
  variant: SchemaPathTree<ServiceVariant, PathKind.Item>,
  variants: SchemaPath<ServiceVariant[], SchemaPathRules.Supported, TPathKind>,
): void {
  requiredText(variant.variantName);
  metadata(variant.variantName, MAX_LENGTH, () => MAX_SERVICE_VARIANT_NAME_LENGTH);
  validate(variant.variantName, ({ value }): MaxLengthError | undefined =>
    (value()?.length ?? 0) > MAX_SERVICE_VARIANT_NAME_LENGTH
      ? { kind: MAX_LENGTH_KIND, max: MAX_SERVICE_VARIANT_NAME_LENGTH }
      : undefined,
  );
  validate(variant.variantName, ({ value, valueOf }): VariantNameTakenError | undefined => {
    const list = valueOf(variants);
    const earlier = list.slice(0, list.indexOf(valueOf(variant)));
    return value()?.trim() &&
      earlier.some(({ variantName }) => sameTextIgnoringCase(variantName, value()))
      ? { kind: VARIANT_NAME_TAKEN_KIND }
      : undefined;
  });
  required(variant.price);
  max(variant.price, MAX_SERVICE_PRICE);
}

/** The hours in their order and the numbers within the backend's limits; every field can be empty. */
export function serviceBookingOptionRules(option: SchemaPathTree<ServiceBookingOption>): void {
  timeRange(option.managementStartTime, option.managementEndTime);
  timeRange(option.onlineStartTime, option.onlineEndTime);
  for (const quantity of [
    option.maxBookingPerHourQuantity,
    option.maxBookingPerDayQuantity,
    option.minItemPerBookingQuantity,
    option.maxItemPerBookingQuantity,
  ]) {
    min(quantity, 1);
    max(quantity, MAX_SERVICE_BOOKING_QUANTITY);
  }
  max(
    option.minItemPerBookingQuantity,
    ({ valueOf }) => valueOf(option.maxItemPerBookingQuantity) ?? undefined,
  );
  min(
    option.maxItemPerBookingQuantity,
    ({ valueOf }) => valueOf(option.minItemPerBookingQuantity) ?? undefined,
  );
}

/** The durations the form shows: the others are sent back as read. */
const TIME_SLOTS: readonly (string | null)[] = Object.values(ServiceTimeSlot);

/** An availability as the backend wants it: a day at least, and the price of what can be booked. */
export function serviceAvailabilityRules(
  option: SchemaPathTree<ServiceAvailabilityOptionDraft>,
): void {
  timeRange(option.startTime, option.endTime);
  minItems(option.daysOfWeek, 1);
  applyEach(option.timeSlotPrices, (timeSlotPrice) =>
    applyWhen(
      timeSlotPrice,
      ({ valueOf }) => TIME_SLOTS.includes(valueOf(timeSlotPrice.timeSlot)),
      (shown) => {
        required(shown.price, { when: ({ valueOf }) => valueOf(shown.isEnabled) });
        max(shown.price, MAX_SERVICE_PRICE);
      },
    ),
  );
  required(option.customTimeSlotMinuteQuantity, {
    when: ({ valueOf }) =>
      valueOf(option.isCustomTimeSlotEnabled) || valueOf(option.customTimeSlotPrice) !== null,
  });
  min(option.customTimeSlotMinuteQuantity, 1);
  max(option.customTimeSlotMinuteQuantity, MAX_CUSTOM_TIME_SLOT_MINUTES);
  required(option.customTimeSlotPrice, {
    when: ({ valueOf }) => valueOf(option.isCustomTimeSlotEnabled),
  });
  max(option.customTimeSlotPrice, MAX_SERVICE_PRICE);
  min(option.maxBookingPerTimeSlotQuantity, 1);
  max(option.maxBookingPerTimeSlotQuantity, MAX_SERVICE_BOOKING_QUANTITY);
}

/**
 * Price, VAT and availabilities in force of an hourly service as the backend wants them. The VAT is
 * of the service or, without it, of every availability sent, at least one.
 */
export function hourlyServicePriceRules(
  path: SchemaPathTree<HourlyServiceDraft>,
  vat: () => HourlyServiceVat = () => ({
    canLackVat: false,
    hiddenAvailabilities: [],
    areBookingOptionsRead: true,
  }),
): void {
  required(path.price);
  max(path.price, MAX_SERVICE_PRICE);
  required(path.vatRate, {
    when: ({ valueOf }) => {
      const { canLackVat, hiddenAvailabilities, areBookingOptionsRead } = vat();
      const options = sentAvailabilities(valueOf(path), hiddenAvailabilities);
      return (
        !canLackVat &&
        (options.some(({ vatRate }) => vatRate === null) ||
          (areBookingOptionsRead && !options.length))
      );
    },
  });
  applyEach(path.bookingOptions, (option) =>
    applyEach(option.availabilityOptions, (availability) =>
      validate(availability.vatRate, ({ value, valueOf }): MissingVatError | undefined =>
        value() === null &&
        valueOf(path.vatRate) === null &&
        !vat().canLackVat &&
        isAvailabilitySent(valueOf(availability)) &&
        sentAvailabilities(valueOf(path)).some(({ vatRate }) => vatRate !== null)
          ? { kind: AVAILABILITY_VAT_MISSING_KIND }
          : undefined,
      ),
    ),
  );
  applyWhen(
    path,
    ({ valueOf }) => !valueOf(path.isPeriodPricingEnabled),
    (always) => applyEach(always.availabilityOptions, serviceAvailabilityRules),
  );
  applyWhen(
    path,
    ({ valueOf }) => valueOf(path.isPeriodPricingEnabled),
    (byPeriod) =>
      applyEach(byPeriod.periodAvailabilities, (periodAvailability) =>
        applyEach(periodAvailability.availabilityOptions, serviceAvailabilityRules),
      ),
  );
}

/**
 * An automatic price as the backend wants it: the price always, a day at least and both hours of the
 * time slots in every period, a service at least.
 */
export function automaticPriceRules(path: SchemaPathTree<AutomaticPriceAddItemRequest>): void {
  required(path.price);
  max(path.price, MAX_SERVICE_PRICE);
  applyEach(path.validityPeriods, (period) => {
    minItems(period.daysOfWeek, 1);
    applyEach(period.timeSlots, (timeSlot) => {
      required(timeSlot.startTime);
      required(timeSlot.endTime);
      timeRange(timeSlot.startTime, timeSlot.endTime);
    });
  });
  validate(path.idBarServices, ({ valueOf }): MinItemsError | undefined =>
    [path.idBarServices, path.idStandardServices, path.idHourlyServices].some(
      (ids) => valueOf(ids).length > 0,
    )
      ? undefined
      : { kind: MIN_ITEMS_KIND, count: 1 },
  );
}

/** Without the services chosen that are no longer there. */
export function withExistingServices(
  values: AutomaticPriceAddItemRequest,
  { barServices, standardServices, hourlyServices }: AutomaticPriceServices,
): AutomaticPriceAddItemRequest {
  const existing = (ids: readonly string[], services: readonly ComboboxItem[]): string[] =>
    ids.filter((idService) => services.some(({ id }) => id === idService));
  return {
    ...values,
    idBarServices: existing(values.idBarServices, barServices),
    idStandardServices: existing(values.idStandardServices, standardServices),
    idHourlyServices: existing(values.idHourlyServices, hourlyServices),
  };
}

/** What would be sent, to compare: the order of the services and of the sectors is not a change. */
export function comparableAutomaticPrice(values: AutomaticPriceAddItemRequest): string {
  return comparableJson({
    ...values,
    idBarServices: [...values.idBarServices].sort(),
    idStandardServices: [...values.idStandardServices].sort(),
    idHourlyServices: [...values.idHourlyServices].sort(),
    idSectors: [...values.idSectors].sort(),
  });
}

const EMPTY_AVAILABILITY = comparableJson(new ServiceAvailabilityOption());

/** One left empty is only what the panel shows where there are none, unless it was saved so. */
function isAvailabilitySent(option: ServiceAvailabilityOptionDraft): boolean {
  return (
    option.isSaved ||
    comparableJson(onlyFieldsOf(ServiceAvailabilityOption, option)) !== EMPTY_AVAILABILITY
  );
}

/** Every availability to send, those in force and of the booking options. */
function sentAvailabilities(
  values: HourlyServiceDraft,
  hiddenAvailabilities: readonly ServiceAvailabilityOptionDraft[] = [],
): ServiceAvailabilityOptionDraft[] {
  return [
    ...(values.isPeriodPricingEnabled
      ? [
          ...values.periodAvailabilities.flatMap((period) => period.availabilityOptions),
          ...hiddenAvailabilities,
        ]
      : values.availabilityOptions),
    ...values.bookingOptions.flatMap((option) => option.availabilityOptions),
  ].filter(isAvailabilitySent);
}

/** The availabilities to send: a period without any is left out, a booking option has `[]`. */
export function withoutEmptyAvailabilities(
  values: HourlyServiceDraft,
): HourlyServiceAddItemRequest {
  return {
    ...values,
    availabilityOptions: values.availabilityOptions.filter(isAvailabilitySent),
    periodAvailabilities: values.periodAvailabilities
      .map((period) => ({
        ...period,
        availabilityOptions: period.availabilityOptions.filter(isAvailabilitySent),
      }))
      .filter(({ availabilityOptions }) => availabilityOptions.length > 0),
    bookingOptions: values.bookingOptions.map((option) => ({
      ...option,
      availabilityOptions: option.availabilityOptions.filter(isAvailabilitySent),
    })),
  };
}

/** The availabilities to send of the kind in force only: the backend keeps one kind of them. */
export function withAvailabilitiesInForce(values: HourlyServiceDraft): HourlyServiceAddItemRequest {
  const sent = withoutEmptyAvailabilities(values);
  return sent.isPeriodPricingEnabled
    ? { ...sent, availabilityOptions: [] }
    : { ...sent, periodAvailabilities: [] };
}

/**
 * A table service as the backend wants it: the days of every availability with their hours, the
 * tables or the seats, the deposit.
 */
export function tableServiceRules(path: SchemaPathTree<TableServiceAddItemRequest>): void {
  applyEach(path.availabilities, (availability) => {
    required(availability.dateFrom);
    required(availability.dateTo);
    required(availability.startTime);
    required(availability.endTime);
    timeRange(availability.startTime, availability.endTime);
    validate(availability.days, ({ value }): MinItemsError | undefined =>
      value().some(({ isEnabled }) => isEnabled) ? undefined : { kind: MIN_ITEMS_KIND, count: 1 },
    );
    applyEach(availability.days, (day) => {
      required(day.startTime, { when: ({ valueOf }) => valueOf(day.isEnabled) });
      required(day.endTime, { when: ({ valueOf }) => valueOf(day.isEnabled) });
      timeRange(day.startTime, day.endTime);
    });
  });
  applyWhen(
    path,
    ({ valueOf }) => valueOf(path.availabilityMode) === TableServiceAvailabilityMode.Tables,
    (tables) => {
      minItems(tables.tableGroups, 1);
      applyEach(tables.tableGroups, (tableGroup) => {
        required(tableGroup.tableQuantity);
        min(tableGroup.tableQuantity, 1);
        max(tableGroup.tableQuantity, MAX_TABLE_QUANTITY);
        required(tableGroup.seatPerTableQuantity);
        min(tableGroup.seatPerTableQuantity, 1);
        max(tableGroup.seatPerTableQuantity, MAX_SEAT_PER_TABLE_QUANTITY);
        validate(
          tableGroup.seatPerTableQuantity,
          ({ value, valueOf }): SeatsTakenError | undefined =>
            value() !== null &&
            valueOf(tables.tableGroups).filter(
              ({ seatPerTableQuantity }) => seatPerTableQuantity === value(),
            ).length > 1
              ? { kind: TABLES_SEATS_TAKEN_KIND }
              : undefined,
        );
      });
    },
  );
  applyWhen(
    path,
    ({ valueOf }) => valueOf(path.availabilityMode) === TableServiceAvailabilityMode.Seats,
    (seats) => {
      required(seats.totalSeatQuantity);
      min(seats.totalSeatQuantity, 1);
      max(seats.totalSeatQuantity, MAX_TOTAL_SEAT_QUANTITY);
    },
  );
  min(path.maxBookingPerTimeSlotQuantity, 1);
  max(path.maxBookingPerTimeSlotQuantity, MAX_SERVICE_BOOKING_QUANTITY);
  applyWhen(
    path,
    ({ valueOf }) => valueOf(path.bookingPayment) === TableServiceBookingPayment.Deposit,
    (deposit) => {
      required(deposit.depositAmount, {
        when: ({ valueOf }) => valueOf(deposit.depositPercentage) === null,
      });
      validate(deposit.depositAmount, ({ value, valueOf }): DepositInEuroError | undefined =>
        value() === null && valueOf(deposit.depositPercentage) !== null
          ? { kind: TABLES_DEPOSIT_IN_EURO_KIND }
          : undefined,
      );
      max(deposit.depositAmount, MAX_SERVICE_PRICE);
      applyWhen(
        deposit,
        ({ valueOf }) => valueOf(deposit.depositAmount) !== null,
        (written) => greaterThan(written.depositAmount, 0),
      );
    },
  );
}
