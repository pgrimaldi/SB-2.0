import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../entities/auth/permission';
import { UnsavedChangesBehaviour } from '../../../behaviours/forms/unsaved-changes.behaviour';
import { I18nText } from '../../i18n/i18n-text/i18n-text';
import { AlertPopup } from '../../shared/ui/dialogs/alert-popup/alert-popup';
import { Spinner } from '../../shared/ui/spinners/spinner/spinner';

@Component({
  selector: 'app-management-menu',
  imports: [AlertPopup, I18nText, RouterLink, RouterLinkActive, Spinner, TranslatePipe],
  templateUrl: './management-menu.html',
  styleUrl: './management-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManagementMenu {
  private readonly authBehaviour = inject(AuthBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly permissions = inject(PermissionBehaviour);

  protected readonly links = computed(() =>
    [
      {
        route: '/beachmap',
        icon: '/assets/images/Manager_Menu_Beachmap.svg',
        label: 'management.menu.beachmap',
        permission: null,
      },
      {
        route: '/bookings',
        icon: '/assets/images/GeneralIcon_Calendar.svg',
        label: 'management.menu.bookings',
        permission: null,
      },
      {
        route: '/warehouse',
        icon: '/assets/images/Manager_Menu_Warehouse.svg',
        label: 'management.menu.warehouse',
        permission: Permission.InventoryRead,
      },
    ].filter(({ permission }) => permission === null || this.permissions.can(permission)),
  );

  protected readonly loggingOut = signal(false);
  protected readonly logoutFailed = signal(false);

  protected async logout(): Promise<void> {
    if (this.loggingOut()) {
      return;
    }
    this.loggingOut.set(true);
    if (!(await this.unsaved.confirmLeave())) {
      this.loggingOut.set(false);
      return;
    }
    const revoked = await this.authBehaviour.logout();
    this.loggingOut.set(false);
    this.logoutFailed.set(!revoked);
  }
}
