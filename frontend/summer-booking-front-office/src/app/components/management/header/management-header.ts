import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { Router, isActive } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../behaviours/auth/permission.behaviour';
import { CalendarTextsBehaviour } from '../../../behaviours/i18n/calendar-texts.behaviour';
import { ManagementFiltersBehaviour } from '../../../behaviours/management/management-filters.behaviour';
import { Permission } from '../../../entities/auth/permission';
import { BookingDayType } from '../../../entities/enums/booking-day-type';
import { AccountPopup } from '../account-popup/account-popup';
import { IconButton } from '../../shared/ui/buttons/icon-button/icon-button';
import { Datepicker } from '../../shared/ui/datepickers/datepicker/datepicker';
import { SearchField } from '../../shared/ui/inputs/search-field/search-field';
import { Select, SelectOption } from '../../shared/ui/selects/select/select';

/** Translation group `management.header.period`. */
interface PeriodTexts {
  full_day: string;
  morning: string;
  afternoon: string;
}

@Component({
  selector: 'app-management-header',
  imports: [AccountPopup, Datepicker, IconButton, SearchField, Select, TranslatePipe],
  templateUrl: './management-header.html',
  styleUrl: './management-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManagementHeader {
  /** Dates and part of the day live in the filters behaviour, read by the management pages. */
  protected readonly filters = inject(ManagementFiltersBehaviour);
  private readonly auth = inject(AuthBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly translateService = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionBehaviour);

  private readonly periodTexts = toSignal(
    this.translateService.stream('management.header.period') as Observable<PeriodTexts>,
    { initialValue: { full_day: '', morning: '', afternoon: '' } },
  );
  protected readonly periods = computed<readonly SelectOption<BookingDayType>[]>(() => [
    { value: BookingDayType.FullDay, label: this.periodTexts().full_day },
    { value: BookingDayType.Morning, label: this.periodTexts().morning },
    { value: BookingDayType.Afternoon, label: this.periodTexts().afternoon },
  ]);
  /** The day (datepicker, "Oggi" / "Non oggi") and the part of the day are chosen only on the Mappa. */
  protected readonly isBeachmap = isActive('/beachmap', this.router);

  protected readonly canOpenConfiguration = computed(() =>
    this.permissions.can(Permission.CatalogRead),
  );

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly isAccountOpen = signal(false);

  protected readonly initial = computed(
    () => this.auth.user()?.email.charAt(0).toUpperCase() ?? '',
  );

  /** The day shown by the Mappa is today: as the button of its day bar. */
  protected readonly showsToday = computed(() =>
    this.dateAdapter.sameDate(this.filters.day(), this.dateAdapter.today()),
  );

  constructor() {
    inject(CalendarTextsBehaviour);
  }

  protected resetToToday(): void {
    this.filters.day.set(this.dateAdapter.today());
  }

  protected openConfiguration(): void {
    void this.router.navigateByUrl('/configuration');
  }

  protected openSettings(): void {
    void this.router.navigateByUrl('/settings');
  }
}
