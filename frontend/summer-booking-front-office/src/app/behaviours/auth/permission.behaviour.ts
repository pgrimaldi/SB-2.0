import { Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Observable, filter, map, take } from 'rxjs';
import { AuthUser } from '../../entities/auth/credentials';
import { Permission } from '../../entities/auth/permission';
import { IdentityService } from '../../services/api/identity/identity.service';
import { AuthBehaviour } from './auth.behaviour';

/**
 * What the signed-in user may do: the permissions of `GET /api/identity/me`, read once per session
 * and kept in memory only. While they are unknown (being read, or the read failed) everything is
 * allowed: the backend still refuses what is not.
 */
@Injectable({ providedIn: 'root' })
export class PermissionBehaviour {
  private readonly identity = inject(IdentityService);
  private readonly auth = inject(AuthBehaviour);
  /** `permissions` null: the read failed. */
  private readonly read = signal<{
    user: AuthUser;
    permissions: ReadonlySet<string> | null;
  } | null>(null);
  /** Undefined while the permissions of the signed-in user are being read. */
  private readonly current = computed(() => {
    const user = this.auth.user();
    const read = this.read();
    if (user === null) {
      return null;
    }
    return read?.user === user ? read.permissions : undefined;
  });
  private readonly isRead = toObservable(this.current).pipe(
    filter((permissions) => permissions !== undefined),
    map(() => undefined),
  );

  constructor() {
    effect((onCleanup) => {
      const user = this.auth.user();
      if (user === null) {
        return;
      }
      const subscription = this.identity.myPermissions().subscribe({
        next: (permissions) => this.read.set({ user, permissions: new Set(permissions) }),
        error: () => this.read.set({ user, permissions: null }),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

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
