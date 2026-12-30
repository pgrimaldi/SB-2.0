import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { NO_AGREEMENT, spotDraftOf } from '../../../../../behaviours/bookings/reservation-draft';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
import { ComboboxItem } from '../../../../../entities/combobox/combobox-item';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { ReservationAdditionals } from '../reservation-additionals/reservation-additionals';
import {
  additionalsOf,
  keptAdditionalsOf,
  missingVoucherDaysOf,
  spotMenuOf,
  voucherMenuOf,
} from '../spot-menus';

/** The empty choice of the packages: the voucher covers the spot alone. */
const NO_PACKAGE = '';

const optionOf = ({ id, value }: ComboboxItem): SelectOption => ({ value: id, label: value });

/** With the item as read, also when it is no longer in its price list. */
function withRead(
  options: readonly SelectOption[],
  id: string | null,
  name: string | null,
): readonly SelectOption[] {
  return id === null || options.some(({ value }) => value === id)
    ? options
    : [{ value: id, label: name ?? '' }, ...options];
}

/**
 * What a spot costs: the hotel of the agreement, the voucher with its package and articles, and the
 * package with its own. They are those of the property, or of the hotel when it has its price list. The
 * voucher covers its articles and takes its price off the package; alone, the customer pays nothing.
 */
@Component({
  selector: 'app-reservation-spot-prices',
  imports: [FilledSelect, ReservationAdditionals, SectionTitle, Toggle, TranslatePipe],
  templateUrl: './reservation-spot-prices.html',
  styleUrl: './reservation-spot-prices.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationSpotPrices {
  readonly line = input.required<ReservationDetailLine>();
  readonly spot = input.required<FieldTree<ReservationSpotDraft>>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly translateService = inject(TranslateService);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly NO_AGREEMENT = NO_AGREEMENT;
  protected readonly agreementIcon = ['/assets/images/Beachmap_Agreement.svg'] as const;
  protected readonly packageIcon = ['/assets/images/Beachmap_Package.svg'] as const;

  private readonly texts = toSignal(
    this.translateService.stream('management.bookings.reservation_detail.spot') as Observable<
      Record<'no_agreement' | 'no_package', string>
    >,
  );
  protected readonly draft = computed(() => this.spot()().value());
  protected readonly isDisabled = computed(() => this.spot()().disabled());

  private readonly agreementPartners = this.booking.agreementPartners;
  private readonly agreementPriceLists = this.booking.agreementPriceLists;
  protected readonly agreementError = computed(
    () => this.agreementPartners.loadError() ?? this.agreementPriceLists.loadError(),
  );
  /** Without the price lists of the hotels none is chosen: the prices could be the wrong ones. */
  protected readonly agreementChoices = computed<readonly SelectOption[]>(() => [
    { value: NO_AGREEMENT, label: this.texts()?.no_agreement ?? '' },
    ...this.booking
      .agreementOptions()
      .filter(
        ({ value }) =>
          this.agreementPriceLists.isRead() || value === this.draft().agreementPartnerId,
      ),
  ]);

  protected readonly canUseVoucher = computed(
    () =>
      this.draft().hasVoucher ||
      !!this.booking.priceListsOf(this.draft().agreementPartnerId)?.voucher,
  );
  private readonly voucherMenu = computed(() => voucherMenuOf(this.booking, this.draft()));
  /** Those that need more days than the booking has. */
  protected readonly missingDays = computed<ReadonlyMap<string, number>>(() => {
    const { packages, additionals } = this.voucherMenu();
    return new Map(
      [...packages, ...additionals].flatMap(({ id }) => {
        const days = missingVoucherDaysOf(this.booking, this.draft(), id);
        return days === null ? [] : [[id, days] as const];
      }),
    );
  });
  protected readonly voucherChoices = computed(() => {
    const { voucherPriceListId, voucherName } = this.line();
    const missingDays = this.missingDays();
    return withRead(
      this.voucherMenu().packages.map((item) => {
        const count = missingDays.get(item.id);
        return count === undefined
          ? optionOf(item)
          : {
              value: item.id,
              label: this.translateService.instant(
                'management.bookings.reservation_detail.spot.min_days',
                { name: item.value, count },
              ) as string,
              isDisabled: true,
            };
      }),
      this.isAgreementAsRead() ? voucherPriceListId : null,
      voucherName,
    );
  });
  protected readonly voucherAdditionals = computed(() => additionalsOf(this.voucherMenu()));

  private readonly menu = computed(() => spotMenuOf(this.booking, this.draft()));
  protected readonly packageField = computed(() =>
    this.booking.usesAgreementPriceList(this.draft())
      ? this.spot().agreementPriceListId
      : this.spot().priceListId,
  );
  protected readonly packageValue = computed(
    () => this.packageField()().value() ?? (this.draft().hasVoucher ? NO_PACKAGE : null),
  );
  protected readonly packageChoices = computed(() => {
    const { priceListId, agreementPriceListId, packageName } = this.line();
    const isOfHotel = this.booking.usesAgreementPriceList(this.draft());
    return [
      ...(this.draft().hasVoucher
        ? [{ value: NO_PACKAGE, label: this.texts()?.no_package ?? '' }]
        : []),
      ...withRead(
        this.menu().packages.map(optionOf),
        isOfHotel ? (this.isAgreementAsRead() ? agreementPriceListId : null) : priceListId,
        packageName,
      ),
    ];
  });
  protected readonly packageError = computed(
    () =>
      (this.booking.usesAgreementPriceList(this.draft())
        ? null
        : this.booking.packages.loadError()) ?? this.validationText.text(this.packageField()),
  );
  protected readonly additionals = computed(() => additionalsOf(this.menu()));
  protected readonly unlisted = computed(() =>
    this.line().additionals.filter(({ priceListId }) => priceListId === null),
  );
  protected readonly additionalsError = computed(() =>
    this.booking.usesAgreementPriceList(this.draft())
      ? null
      : this.booking.additionalItems.loadError(),
  );
  private readonly isAgreementAsRead = computed(
    () => (this.draft().agreementPartnerId || null) === this.line().agreementPartnerId,
  );

  constructor() {
    // Asked by something else that changes: without its error Salva is off with no reason.
    effect(() => {
      const { priceListId, agreementPriceListId, voucherPriceListId } = this.spot();
      const fields = [priceListId, agreementPriceListId, voucherPriceListId];
      const missing = this.booking.isNew() ? [] : fields.filter((field) => field().invalid());
      untracked(() => missing.forEach((field) => field().markAsTouched()));
    });
  }

  protected retryAgreements(): void {
    this.agreementPartners.retry();
    this.agreementPriceLists.retry();
  }

  /**
   * Another hotel has other prices: its package and voucher are to choose. Those of the property stay
   * only from a hotel without a price list to another one. The hotel of the booking gives back what the
   * booking has.
   */
  protected chooseAgreement(agreementPartnerId: string | null): void {
    const line = this.line();
    const draft = this.draft();
    const idPartner = agreementPartnerId ?? NO_AGREEMENT;
    if (idPartner === draft.agreementPartnerId) {
      return;
    }
    if (idPartner && idPartner === line.agreementPartnerId) {
      const { spotId, from, to, isRemoved } = draft;
      this.change({ ...spotDraftOf(line, draft.line), spotId, from, to, isRemoved });
      return;
    }
    const isOfProperty = draft.priceListId !== null || !draft.agreementPartnerId;
    const keepsPrices = isOfProperty && !this.booking.priceListsOf(idPartner)?.priceList;
    this.change({
      agreementPartnerId: idPartner,
      agreementPriceListId: null,
      hasVoucher: false,
      voucherPriceListId: null,
      voucherAdditionals: [],
      ...(keepsPrices ? {} : { priceListId: null, additionals: [] }),
    });
  }

  protected toggleVoucher(hasVoucher: boolean): void {
    this.change({ hasVoucher, voucherPriceListId: null, voucherAdditionals: [] });
  }

  protected chooseVoucher(voucherPriceListId: string | null): void {
    this.change({
      voucherPriceListId,
      voucherAdditionals: keptAdditionalsOf(this.draft().voucherAdditionals, {
        ...this.voucherMenu(),
        idPackage: voucherPriceListId,
      }),
    });
  }

  protected choosePackage(value: string | null): void {
    const idPackage = value || null;
    const additionals = keptAdditionalsOf(this.draft().additionals, { ...this.menu(), idPackage });
    this.change(
      this.booking.usesAgreementPriceList(this.draft())
        ? { agreementPriceListId: idPackage, additionals }
        : { priceListId: idPackage, additionals },
    );
  }

  private change(change: Partial<ReservationSpotDraft>): void {
    this.spot()().value.update((draft) => ({ ...draft, ...change }));
  }

  protected retryAdditionals(): void {
    this.booking.additionalItems.retry();
  }

  protected retryPackages(): void {
    this.booking.packages.retry();
  }
}
