import { Injectable, Signal, computed, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Observable, filter, map, take } from 'rxjs';
import { Permission } from '../../entities/auth/permission';
import { MeBehaviour } from './me.behaviour';

/**
 * What the signed-in user may do: the permissions of `GET /api/identity/me`, read by `MeBehaviour`.
 * While they are unknown (being read, or the read failed) everything is allowed: the backend still
 * refuses what is not.
 */
@Injectable({ providedIn: 'root' })
export class PermissionBehaviour {
  private readonly me = inject(MeBehaviour).me;
  /** Undefined while the permissions of the signed-in user are being read. */
  private readonly current = computed(() => {
    const me = this.me();
    return me ? new Set<string>(me.permissions) : me;
  });
  private readonly isRead = toObservable(this.current).pipe(
    filter((permissions) => permissions !== undefined),
    map(() => undefined),
  );

  /** Without a permission: allowed to everybody. */
  can(permission: Permission | undefined): boolean {
    const permissions = this.current();
    return !permission || !permissions || permissions.has(permission);
  }

  /** For the buttons a permission turns on. */
  isDenied(permission: Permission): Signal<boolean> {
    return computed(() => !this.can(permission));
  }

  /** Emits once the permissions of the signed-in user are read (or their read failed). */
  whenRead(): Observable<void> {
    return this.isRead.pipe(take(1));
  }
}
