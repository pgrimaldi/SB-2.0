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
import { EMPTY, Subscription } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ComboboxItem } from '../../../../../entities/combobox/combobox-item';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { BathhouseGeneralInformation } from '../../../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { NotificationService } from '../../../../../services/api/notification/notification.service';
import { RowOrStack } from '../../../../shared/layout/row-or-stack/row-or-stack';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { boldParts } from '../../../../shared/ui/texts/bold-text';
import { ReadErrorPopup } from '../../../read-error-popup/read-error-popup';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationSummaryTemplates } from '../reservation-summary-templates/reservation-summary-templates';
import { summaryMessageOf, whatsappUrlOf } from './summary-message';

const KEY = 'management.bookings.reservation_detail.send_summary_popup';
const NEW_TAB = '_blank';
const NEW_TAB_FEATURES = 'noopener,noreferrer';

/**
 * "Invia riepilogo prenotazione": the message for the customer, about the booking as saved. It can be
 * printed and opened in WhatsApp, where the user sends it. The dropdown has the templates of the
 * property, which "Imposta modelli" changes in the same popup, but the text is still the "Default" one
 * of the frontend: the text of a template and the email need APIs the backend does not have yet.
 */
@Component({
  selector: 'app-reservation-send-summary-popup',
  imports: [
    Button,
    FilledSelect,
    ReadErrorPopup,
    ReservationSummaryTemplates,
    RowOrStack,
    TranslatePipe,
  ],
  templateUrl: './reservation-send-summary-popup.html',
  styleUrl: './reservation-send-summary-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationSendSummaryPopup extends BasePopup {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly auth = inject(AuthBehaviour);
  private readonly notifications = inject(NotificationService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly key = KEY;
  protected readonly emailIcon = ['/assets/images/GeneralIcon_MailSend.svg'] as const;
  protected readonly whatsappIcon = ['/assets/images/ReservationDetail_Whatsapp.svg'] as const;
  /** The data of the property are being read: the popup opens after them. */
  readonly isLoading = signal(false);
  protected readonly loadProblem = signal<ApiProblem | null>(null);
  private loading?: Subscription;
  private readonly bathhouse = signal<BathhouseGeneralInformation | null>(null);
  private readonly reservation = this.booking.reservation;
  protected readonly hasUnsavedChanges = this.booking.hasUnsavedChanges;
  protected readonly isSettingTemplates = signal(false);
  private readonly templatesView = viewChild(ReservationSummaryTemplates);
  protected readonly idTemplate = signal<string | null>(null);
  protected readonly templates: DropdownList<ComboboxItem> = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.notifications.summaryTemplateCombobox() : EMPTY),
    this.errorText,
    () => this.idTemplate.set(this.templates.items().at(0)?.id ?? null),
  );
  protected readonly templateOptions = computed<readonly SelectOption[]>(() =>
    this.templates.items().map(({ id, value }) => ({ value: id, label: value })),
  );
  protected readonly message = computed(() => {
    const reservation = this.reservation();
    const bathhouse = this.bathhouse();
    return (
      reservation &&
      bathhouse &&
      summaryMessageOf(
        reservation,
        bathhouse,
        this.formats(),
        (text, values) => this.translateService.instant(`${KEY}.message.${text}`, values) as string,
      )
    );
  });
  protected readonly bookingParts = computed(() => boldParts(this.message()?.booking));
  protected readonly whatsappUrl = computed(() => {
    const message = this.message();
    return message && whatsappUrlOf(this.reservation()?.customer ?? null, message);
  });

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        untracked(() => this.showMessage());
      }
    });
  }

  /** Opens once the data of the property are read. */
  start(): void {
    if (this.isLoading()) {
      return;
    }
    this.isLoading.set(true);
    this.loading = this.booking.bathhouse.subscribe({
      next: (bathhouse) => {
        this.isLoading.set(false);
        this.bathhouse.set(bathhouse);
        this.open.set(true);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.loadProblem.set(toApiProblem(error));
      },
    });
  }

  /** At every opening and back from "Imposta modelli": the templates are read again. */
  protected showMessage(): void {
    this.isSettingTemplates.set(false);
    this.idTemplate.set(null);
    this.templates.clear();
    this.templates.load();
  }

  protected print(): void {
    this.window?.print();
  }

  protected sendWhatsapp(): void {
    const url = this.whatsappUrl();
    if (url) {
      this.window?.open(url, NEW_TAB, NEW_TAB_FEATURES);
    }
  }

  protected override isCloseDisabled(): boolean {
    return !!this.templatesView()?.isSaving();
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  private async leave(): Promise<void> {
    const templatesView = this.templatesView();
    if (
      !this.isCloseDisabled() &&
      (!templatesView || (await this.unsaved.confirmDiscard(templatesView)))
    ) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.loading?.unsubscribe();
    this.templates.destroy();
    super.ngOnDestroy();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(40rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__send__summary__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }
}
