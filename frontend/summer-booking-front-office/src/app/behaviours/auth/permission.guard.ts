import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Permission } from '../../entities/auth/permission';
import { PermissionBehaviour } from './permission.behaviour';

/** Without `permission` the address takes to `fallback`, by default the map. */
export function permissionGuard(
  permission: Permission,
  fallback: (permissions: PermissionBehaviour) => string = () => '/beachmap',
): CanActivateFn {
  return () => {
    const permissions = inject(PermissionBehaviour);
    const router = inject(Router);
    return permissions
      .whenRead()
      .pipe(map(() => permissions.can(permission) || router.parseUrl(fallback(permissions))));
  };
}
