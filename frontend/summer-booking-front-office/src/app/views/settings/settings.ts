import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  SettingsLink,
  SettingsMenu,
} from '../../components/management/settings/settings-menu/settings-menu';
import { SETTINGS_PAGES } from './settings-pages';
import { PermissionBehaviour } from '../../behaviours/auth/permission.behaviour';

@Component({
  selector: 'app-settings',
  imports: [RouterOutlet, SettingsMenu],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings {
  private readonly permissions = inject(PermissionBehaviour);

  protected readonly links = computed<readonly SettingsLink[]>(() =>
    SETTINGS_PAGES.filter(({ readPermission }) => this.permissions.can(readPermission)).map(
      ({ path, label }) => ({ route: `/settings/${path}`, label }),
    ),
  );
}
