import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Me } from '../../entities/account/me';
import { AuthUser } from '../../entities/auth/credentials';
import { ApiProblem } from '../../entities/errors/api-problem';
import { IdentityService } from '../../services/api/identity/identity.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';
import { DATA_RELOAD } from '../../components/shared/ui/data/data-reload';
import { AuthBehaviour } from './auth.behaviour';

/**
 * The signed-in user (`GET /api/identity/me`), read as soon as the session opens and kept in memory
 * only. Read again when the language changes, because the name of the license plan is translated.
 */
@Injectable({ providedIn: 'root' })
export class MeBehaviour {
  private readonly identity = inject(IdentityService);
  private readonly auth = inject(AuthBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly attempt = signal(0);
  /** `me` null: the read failed. */
  private readonly read = signal<{
    user: AuthUser;
    me: Me | null;
    problem: ApiProblem | null;
  } | null>(null);

  /** Undefined while being read; null without a session or when the read failed. */
  readonly me = computed(() => {
    const user = this.auth.user();
    const read = this.read();
    if (user === null) {
      return null;
    }
    return read?.user === user ? read.me : undefined;
  });
  /** Why the last read failed. */
  readonly problem = computed(() => this.read()?.problem ?? null);
  /** The email as saved, also right after a change; the one of the session until the read answers. */
  readonly email = computed(() => this.me()?.email ?? this.auth.user()?.email ?? '');

  constructor() {
    effect((onCleanup) => {
      const user = this.auth.user();
      this.dataReload?.();
      this.attempt();
      if (user === null) {
        return;
      }
      const subscription = this.identity.me().subscribe({
        next: (me) => this.read.set({ user, me, problem: null }),
        error: (error: unknown) => this.read.set({ user, me: null, problem: toApiProblem(error) }),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  /** The answer of a save: the user as saved, with its new version. */
  saved(me: Me): void {
    const user = this.auth.user();
    if (user !== null) {
      this.read.set({ user, me, problem: null });
    }
  }

  /** After a failed read or a version conflict: being read again until the answer. */
  reload(): void {
    this.read.set(null);
    this.attempt.update((attempt) => attempt + 1);
  }
}
