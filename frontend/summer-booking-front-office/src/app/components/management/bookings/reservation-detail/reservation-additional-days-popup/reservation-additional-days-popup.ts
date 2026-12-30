import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { DayCalendar } from '../../../../shared/ui/datepickers/day-calendar/day-calendar';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';

/** The days of a spot on which an article is needed; none chosen: all of them. */
@Component({
  selector: 'app-reservation-additional-days-popup',
  imports: [Button, DayCalendar, TranslatePipe],
  templateUrl: './reservation-additional-days-popup.html',
  styleUrl: './reservation-additional-days-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationAdditionalDaysPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  readonly name = input.required<string>();
  readonly from = input.required<string | null>();
  readonly to = input.required<string | null>();
  readonly dates = input.required<readonly string[]>();
  readonly chosen = output<string[]>();

  private readonly unsaved = inject(UnsavedChangesBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcons = [
    '/assets/images/GeneralIcon_Previous.svg',
    '/assets/images/GeneralIcon_Next.svg',
  ] as const;
  protected readonly days = signal<string[]>([]);
  private pristine = '';

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => this.start());
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && this.days().join() !== this.pristine;
  }

  protected confirm(): void {
    this.chosen.emit(this.days());
    this.close();
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(24rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__additional__days__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }

  /** The days that the spot no longer has are left out. */
  private start(): void {
    const from = this.from() ?? '';
    const to = this.to() ?? '';
    this.days.set(this.dates().filter((day) => from <= day && day <= to));
    this.pristine = this.days().join();
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
