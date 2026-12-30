import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subscription, forkJoin } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { PrepaidCard } from '../../../../../entities/payment/prepaid-card';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { PaymentService } from '../../../../../services/api/payment/payment.service';
import { RowOrStack } from '../../../../shared/layout/row-or-stack/row-or-stack';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { AlertPopup } from '../../../../shared/ui/dialogs/alert-popup/alert-popup';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationPrepaidCardCredit } from '../reservation-prepaid-card-credit/reservation-prepaid-card-credit';
import { ReservationPrepaidCardMovements } from '../reservation-prepaid-card-movements/reservation-prepaid-card-movements';
import { whatsappChatOf } from '../whatsapp-chat';
import { code128Of } from './code-128';

const KEY = 'management.bookings.reservation_detail.prepaid_card';
const NEW_TAB = '_blank';
const NEW_TAB_FEATURES = 'noopener,noreferrer';

/** What the popup shows, by the key of its title. */
enum PrepaidCardView {
  Card = 'title',
  Movements = 'movements',
  Credit = 'add_credit',
}

/**
 * The prepaid card of the customer, read when the popup opens: its credit, its number as a barcode and
 * its movements. Credit added, the card made, sent or deleted are done at once: they are of the
 * customer, not of the booking.
 */
@Component({
  selector: 'app-reservation-prepaid-card-popup',
  imports: [
    AlertPopup,
    Button,
    CenteredMessagePopup,
    ConfirmPopup,
    IconButton,
    ReservationPrepaidCardCredit,
    ReservationPrepaidCardMovements,
    RowOrStack,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-prepaid-card-popup.html',
  styleUrl: './reservation-prepaid-card-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationPrepaidCardPopup extends BasePopup {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly payments = inject(PaymentService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly window = inject(DOCUMENT).defaultView;
  protected readonly isManageDenied = inject(PermissionBehaviour).isDenied(Permission.WalletManage);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly PrepaidCardView = PrepaidCardView;
  protected readonly key = KEY;
  protected readonly backIcon = ['/assets/images/GeneralIcon_ArrowLeft.svg'] as const;
  protected readonly emailIcon = ['/assets/images/GeneralIcon_MailSendBlue.svg'] as const;
  protected readonly whatsappIcon = ['/assets/images/ReservationDetail_WhatsappBlue.svg'] as const;

  protected readonly view = signal(PrepaidCardView.Card);
  private readonly creditView = viewChild(ReservationPrepaidCardCredit);
  /** Null when the customer has none, or until it is read. */
  protected readonly card = signal<PrepaidCard | null>(null);
  protected readonly isReading = signal(false);
  private reading?: Subscription;
  private readonly readProblem = signal<ApiProblem | null>(null);
  protected readonly readErrorMessage = this.errorText.message(this.readProblem);

  protected readonly isActing = this.booking.isActing;
  private readonly customer = computed(() => this.booking.reservation()?.customer ?? null);
  private readonly bathhouseName = signal('');
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly balance = computed(() => this.formats().amount(this.card()?.balance ?? 0));
  protected readonly hasCredit = computed(() => (this.card()?.balance ?? 0) > 0);
  protected readonly barcode = computed(() => code128Of(this.card()?.cardNumber ?? ''));
  protected readonly whatsappUrl = computed(() => {
    const number = this.card()?.cardNumber;
    return number
      ? whatsappChatOf(
          this.customer(),
          this.translateService.instant(`${KEY}.whatsapp_message`, {
            name: this.bathhouseName(),
            number,
            amount: this.balance(),
          }) as string,
        )
      : null;
  });

  private readonly createProblem = signal<ApiProblem | null>(null);
  protected readonly createErrorMessage = this.errorText.message(this.createProblem);
  protected readonly isSending = signal(false);
  protected readonly isDeleteAsked = signal(false);
  private readonly deleteProblem = signal<ApiProblem | null>(null);
  protected readonly deleteErrorMessage = this.errorText.message(this.deleteProblem);
  private readonly alertProblem = signal<ApiProblem | null>(null);
  protected readonly alertMessage = this.errorText.message(this.alertProblem);
  protected readonly isAlertShown = signal(false);
  /** "Operazione completata". */
  protected readonly isDone = signal(false);

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        untracked(() => this.read());
      }
    });
  }

  protected read(): void {
    const idCustomer = this.customer()?.id;
    if (!idCustomer) {
      return;
    }
    this.view.set(PrepaidCardView.Card);
    this.card.set(null);
    this.readProblem.set(null);
    this.createProblem.set(null);
    this.isReading.set(true);
    this.reading?.unsubscribe();
    this.reading = forkJoin([
      this.payments.prepaidCardOf(idCustomer),
      this.booking.bathhouse,
    ]).subscribe({
      next: ([card, { bathhouseName }]) => {
        this.isReading.set(false);
        this.bathhouseName.set(bathhouseName ?? '');
        this.card.set(card);
      },
      error: (error: unknown) => {
        this.isReading.set(false);
        this.readProblem.set(toApiProblem(error));
      },
    });
  }

  protected create(): void {
    const idCustomer = this.customer()?.id;
    if (!idCustomer) {
      return;
    }
    this.createProblem.set(null);
    this.booking.send(
      () => this.payments.createPrepaidCard(idCustomer),
      (card) => this.card.set(card),
      (problem) => {
        if (problem.code === ApiErrorCode.PaymentPrepaidCardExists) {
          this.read();
        } else {
          this.createProblem.set(problem);
        }
      },
      isBookingReadAgain,
    );
  }

  protected creditAdded(card: PrepaidCard): void {
    this.card.set(card);
    this.view.set(PrepaidCardView.Card);
    this.isDone.set(true);
  }

  protected sendEmail(): void {
    const idCard = this.card()?.id;
    if (!idCard) {
      return;
    }
    this.isSending.set(true);
    this.booking.send(
      () => this.payments.sendPrepaidCard(idCard),
      () => {
        this.isSending.set(false);
        this.isDone.set(true);
      },
      (problem) => {
        this.isSending.set(false);
        this.showAlert(problem);
      },
      isBookingReadAgain,
    );
  }

  protected sendWhatsapp(): void {
    const url = this.whatsappUrl();
    if (url) {
      this.window?.open(url, NEW_TAB, NEW_TAB_FEATURES);
    }
  }

  protected askDelete(): void {
    this.deleteProblem.set(null);
    this.isDeleteAsked.set(true);
  }

  protected delete(): void {
    const idCard = this.card()?.id;
    if (!idCard) {
      return;
    }
    this.deleteProblem.set(null);
    this.booking.send(
      () => this.payments.deletePrepaidCard(idCard, this.hasCredit()),
      () => {
        this.isDeleteAsked.set(false);
        this.close();
        this.isDone.set(true);
      },
      (problem) => this.deleteFailed(problem),
      isBookingReadAgain,
    );
  }

  /** The error of a call on the card; when the card is no longer there it is read again. */
  protected showAlert(problem: ApiProblem): void {
    this.alertProblem.set(problem);
    this.isAlertShown.set(true);
    if (problem.code === ApiErrorCode.PaymentPrepaidCardNotFound) {
      this.isDeleteAsked.set(false);
      this.read();
    }
  }

  protected async goBack(): Promise<void> {
    if (await this.canLeaveView()) {
      this.view.set(PrepaidCardView.Card);
    }
  }

  protected override isCloseDisabled(): boolean {
    return this.isActing();
  }

  protected override closeRequested(): void {
    if (!this.isActing()) {
      void this.leave();
    }
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(44rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__prepaid__card__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }

  private deleteFailed(problem: ApiProblem): void {
    if (problem.code === ApiErrorCode.PaymentPrepaidCardNotFound) {
      this.showAlert(problem);
      return;
    }
    // Credit added meanwhile: the user confirms again, told what is lost.
    if (problem.code === ApiErrorCode.PaymentPrepaidCardHasCredit) {
      const balance = Number(problem.args?.['balance'] ?? 0);
      this.card.update((card) => card && { ...card, balance });
    }
    this.deleteProblem.set(problem);
  }

  private canLeaveView(): Promise<boolean> {
    const creditView = this.creditView();
    return creditView ? this.unsaved.confirmDiscard(creditView) : Promise.resolve(true);
  }

  private async leave(): Promise<void> {
    if (await this.canLeaveView()) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.reading?.unsubscribe();
    super.ngOnDestroy();
  }
}

/** Never: the card is of the customer, and reading the booking again loses the changes not saved. */
function isBookingReadAgain(): boolean {
  return false;
}
