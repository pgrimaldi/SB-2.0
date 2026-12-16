import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  defer,
  finalize,
  firstValueFrom,
  map,
  of,
  retry,
  shareReplay,
  switchMap,
  throwError,
  timeout,
  timer,
} from 'rxjs';
import {
  AuthSession,
  AuthUser,
  LoginRequest,
  TwoFactorRequired,
} from '../../entities/auth/credentials';
import { LogoutOutcome } from '../../entities/auth/logout-outcome';
import { Session } from '../../entities/auth/session';
import { TabMessage } from '../../entities/auth/tab-message';
import { AuthService } from '../../services/api/auth/auth.service';
import { AUTH_LOCK } from './auth-lock';

/**
 * Non-secret mark that a sign-in happened in this browser, so that start-up asks for a new access
 * token only when a refresh cookie may exist (anonymous visitors make no request). It follows
 * "remember me": sessionStorage (ends with the browser) or localStorage.
 */
const SIGNED_IN_KEY = 'sb.signed-in';
/**
 * Random, non-secret name of the session that owns the refresh cookie of this browser, written by
 * the tab that signed in. Shared by every tab (localStorage) whatever "remember me" says, as the
 * cookie is: the tabs of that session take it at start-up, and a tab that finds another name there
 * knows the cookie is no longer its own.
 */
const SESSION_NAME_KEY = 'sb.session-name';
/** Where older versions kept the token (readable by scripts): removed at start-up. */
const LEGACY_SESSION_KEY = 'sb.session';
const TWO_FACTOR_REQUIRED_FIELD = 'twoFactorRequired' satisfies keyof TwoFactorRequired;
/** The random `state` sent to Stripe Connect, for the return from it: it ends with the session. */
export const STRIPE_CONNECT_STATE_KEY = 'sb.stripe-connect-state';
const CHANNEL_NAME = 'sb-auth';
export const LOGOUT_RETRY_DELAY = 1000;
/** A call on the refresh cookie that has not answered by then fails, and the next one can start. */
export const COOKIE_CALL_TIMEOUT = 15_000;

/**
 * Signed-in session (OWASP guidance for single-page apps):
 * - the access token (short-lived) lives only in memory, never in storage, and goes only to our API;
 * - the refresh token is in an HttpOnly, Secure, SameSite=Strict cookie handled by the server, with
 *   rotation and revocation: scripts cannot read it;
 * - at start-up and when the access token expires, a new one comes from the cookie (`refresh`).
 * Standard session: it ends when the browser is closed; "remember me": it lasts as long as the server
 * says. Logout ends the session only once the server has revoked it (OWASP: server-side
 * invalidation), then in every tab.
 */
@Injectable({ providedIn: 'root' })
export class AuthBehaviour implements OnDestroy {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly lock = inject(AUTH_LOCK);

  private readonly session = signal<Session | null>(null);
  private readonly channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);
  private refreshing: Observable<string | null> | null = null;
  /**
   * Goes up whenever the session changes hands (sign-in, sign-out, expiry, sign-out in another tab),
   * not with a normal refresh: an answer that arrives later for an older generation is ignored.
   */
  private generation = 0;
  /** See SESSION_NAME_KEY; null while this tab has no session. */
  private sessionName: string | null = null;

  /**
   * The same while the same account (its id) works on the same property with the same role: a
   * refresh of the token gives a new object, which must change nothing in the pages (what is typed
   * stays, tables keep their page). A new email does not count, so its email is the one of the first
   * token: the current one is `MeBehaviour.email`.
   */
  readonly user = computed(() => this.session()?.user ?? null, { equal: sameUser });

  constructor() {
    this.sessionStorage()?.removeItem(LEGACY_SESSION_KEY);
    this.localStorage()?.removeItem(LEGACY_SESSION_KEY);
    this.channel?.addEventListener('message', this.otherTabMessage);
  }

  isAuthenticated(): boolean {
    return this.session() !== null;
  }

  token(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /** For whoever sends a request with the token: is the answer still about the same session? */
  sessionGeneration(): number {
    return this.generation;
  }

  /**
   * False, with no session, when the account asks for the second step of two-step verification:
   * the app does not handle it yet, and its `mfaToken` is not kept.
   */
  login(request: LoginRequest): Observable<boolean> {
    return this.oneAtATime(() => this.authService.login(request)).pipe(
      map((answer) => {
        if (TWO_FACTOR_REQUIRED_FIELD in answer) {
          return false;
        }
        this.start(answer, request.remember);
        return true;
      }),
    );
  }

  /**
   * After sign-in: the server has already set the refresh cookie, so the other tabs leave the session
   * they had (see `leaveHere`).
   */
  start({ accessToken, user }: AuthSession, remember: boolean): void {
    this.changeHands();
    this.session.set({ accessToken, user });
    this.forgetLogin();
    (remember ? this.localStorage() : this.sessionStorage())?.setItem(SIGNED_IN_KEY, 'true');
    this.sessionName = crypto.randomUUID();
    this.localStorage()?.setItem(SESSION_NAME_KEY, this.sessionName);
    this.tellLogin();
  }

  /**
   * Called at start-up. When the server cannot be reached the app opens without a session and keeps
   * the marks: the next visit tries again.
   */
  async restore(): Promise<void> {
    if (
      this.sessionStorage()?.getItem(SIGNED_IN_KEY) ||
      this.localStorage()?.getItem(SIGNED_IN_KEY)
    ) {
      await firstValueFrom(this.refresh()).catch(() => undefined);
    }
  }

  /**
   * New access token from the refresh cookie; concurrent callers share one request. Null when the
   * server refuses (session expired or revoked): the user is then signed out here and in the other
   * tabs of the session, and goes back to the home if a session was in use (at start-up nobody was
   * signed in yet). Null when the cookie
   * now belongs to another user or property: this tab leaves (see `leaveHere`). Null also when
   * the session changed hands meanwhile: the answer belongs to the old one and changes nothing, so a
   * late answer can neither reopen a closed session nor replace or close the next one. A refresh
   * that waited for a sign-in or a logout asks the server nothing once the session has changed hands,
   * nor when the cookie now belongs to another session (this tab leaves), nor, at start-up, when
   * someone signed in in another tab while this one was opening (not the session it was opening).
   * Fails, changing nothing, when the server cannot be reached (offline, server down, time limit):
   * only the server's refusal ends a session.
   */
  refresh(): Observable<string | null> {
    const generation = this.generation;
    const ownerAtStart = this.cookieOwner();
    const refreshing = (this.refreshing ??= this.oneAtATime(() => {
      if (generation !== this.generation) {
        return of(null);
      }
      if (!this.isAuthenticated() && this.cookieOwner() !== ownerAtStart) {
        this.sessionStorage()?.removeItem(SIGNED_IN_KEY);
        return of(null);
      }
      if (!this.ownsCookie()) {
        this.leaveHere();
        return of(null);
      }
      return this.authService.refresh();
    }).pipe(
      map((answer) => {
        if (!answer || generation !== this.generation) {
          return null;
        }
        const { accessToken, user } = answer;
        const current = this.user();
        if (current && (current.id !== user.id || current.propertyId !== user.propertyId)) {
          this.leaveHere();
          return null;
        }
        this.session.set({ accessToken, user });
        if (!this.sessionName) {
          // A tab that opens on a session started elsewhere (or by an older version, without a name).
          this.sessionName = this.cookieOwner() ?? crypto.randomUUID();
          this.localStorage()?.setItem(SESSION_NAME_KEY, this.sessionName);
        }
        return accessToken;
      }),
      catchError((error: unknown) => {
        if (!isSessionOver(error)) {
          return throwError(() => error);
        }
        if (generation === this.generation) {
          if (this.isAuthenticated()) {
            this.tellLogout();
            this.expire();
          } else {
            this.clear();
          }
        }
        return of(null);
      }),
      finalize(() => {
        if (this.refreshing === refreshing) {
          this.refreshing = null;
        }
      }),
      shareReplay(1),
    ));
    return refreshing;
  }

  /**
   * A call that closes every session of the account and opens a new one for this browser, with a new
   * refresh cookie (the change of the password). It waits its turn as the other calls on the cookie
   * and is sent only for the session that asked, while the cookie is still its own (otherwise this
   * tab leaves, see `leaveHere`); this tab then goes on with the new token, as after a refresh. Its
   * 401 renews the token outside the turn and repeats the call once. False, changing nothing here,
   * when the session changed hands meanwhile.
   */
  renew(call: () => Observable<AuthSession>): Observable<boolean> {
    return this.renewWith(call, (session) => session).pipe(map((answer) => answer !== null));
  }

  /**
   * As `renew`, for a call whose answer brings the new session only sometimes (`sessionOf`, null
   * when it does not): answers the answer, or null, changing nothing here, when the session changed
   * hands meanwhile.
   */
  renewWith<T>(
    call: () => Observable<T>,
    sessionOf: (answer: T) => AuthSession | null,
  ): Observable<T | null> {
    const generation = this.generation;
    const send = (): Observable<T | null> =>
      this.oneAtATime(() => {
        if (generation !== this.generation) {
          return of(null);
        }
        if (!this.ownsCookie()) {
          this.leaveHere();
          return of(null);
        }
        return call();
      });
    return send().pipe(
      catchError((error: unknown) =>
        isSessionOver(error) && generation === this.generation
          ? this.refresh().pipe(switchMap((fresh) => (fresh ? send() : throwError(() => error))))
          : throwError(() => error),
      ),
      map((answer) => {
        if (answer === null || generation !== this.generation) {
          return null;
        }
        const session = sessionOf(answer);
        if (session) {
          this.session.set({ accessToken: session.accessToken, user: session.user });
        }
        return answer;
      }),
    );
  }

  /**
   * Signs out: asks the server to revoke the session (one more try after a failure). Only when the
   * server confirms, or answers that there is no session left (401), the session ends here and in the
   * other tabs and the user goes home. Resolves false when the server could not be reached: the user
   * is then still signed in, as the session is still valid on the server.
   * Both tries run in one turn of the lock and only for the session that asked: once it has changed
   * hands, or the cookie belongs to another session, nothing more is sent (the cookie could be that
   * of the new session) and the result changes nothing.
   */
  async logout(): Promise<boolean> {
    const generation = this.generation;
    const name = this.sessionName;
    const stillOurs = () => generation === this.generation && this.ownsCookie();
    const outcome = await firstValueFrom(
      this.oneAtATime(() =>
        defer(() => (stillOurs() ? this.authService.logout() : of(undefined))).pipe(
          retry({
            count: 1,
            delay: (error) =>
              isSessionOver(error) ? throwError(() => error) : timer(LOGOUT_RETRY_DELAY),
          }),
          map(() => (stillOurs() ? LogoutOutcome.Revoked : LogoutOutcome.Gone)),
          catchError((error) =>
            of(isSessionOver(error) ? LogoutOutcome.Revoked : LogoutOutcome.Failed),
          ),
        ),
      ).pipe(catchError(() => of(LogoutOutcome.Failed))),
    );
    if (outcome === LogoutOutcome.Failed) {
      return false;
    }
    if (outcome === LogoutOutcome.Revoked && generation === this.generation) {
      this.tellLogout(name);
      this.expire();
    } else if (generation === this.generation) {
      this.leaveHere();
    }
    return true;
  }

  /** The session is over (refused by the server, or ended in another tab): back to the home. */
  expire(): void {
    this.clear();
    void this.router.navigateByUrl('/');
  }

  /**
   * The mark of this tab always goes. What the whole browser shares (the remembered mark, the session
   * name) goes only while the cookie is still this session's: another tab may have signed in since,
   * and that session must still open on the next visit.
   */
  private clear(): void {
    const ownsCookie = this.ownsCookie();
    this.changeHands();
    this.session.set(null);
    this.sessionName = null;
    this.forgetTab();
    if (ownsCookie) {
      this.localStorage()?.removeItem(SIGNED_IN_KEY);
      this.localStorage()?.removeItem(SESSION_NAME_KEY);
    }
  }

  /**
   * False when another tab has signed in since: the cookie is then that session's. True without a
   * name to compare (start-up, storage blocked): nothing says otherwise.
   */
  private ownsCookie(): boolean {
    const owner = this.cookieOwner();
    return !this.sessionName || !owner || owner === this.sessionName;
  }

  private cookieOwner(): string | null {
    return this.localStorage()?.getItem(SESSION_NAME_KEY) ?? null;
  }

  private tellLogin(): void {
    this.tell(false, this.sessionName);
  }

  private tellLogout(session = this.sessionName): void {
    this.tell(true, session);
  }

  private tell(isLogout: boolean, session: string | null): void {
    if (session) {
      this.channel?.postMessage({ isLogout, session } satisfies TabMessage);
    }
  }

  /**
   * Runs a call on the refresh cookie once no other one is running, in this tab or another (see
   * AuthLock), and lets the next one start when it answers, fails, is cancelled or times out.
   */
  private oneAtATime<T>(call: () => Observable<T>): Observable<T> {
    return new Observable<T>((subscriber) => {
      const abort = new AbortController();
      this.lock
        .run(
          () =>
            new Promise<void>((release) => {
              if (subscriber.closed) {
                release();
                return;
              }
              subscriber.add(
                call().pipe(timeout(COOKIE_CALL_TIMEOUT), finalize(release)).subscribe(subscriber),
              );
            }),
          abort.signal,
        )
        .catch((error: unknown) => {
          if (!abort.signal.aborted) {
            subscriber.error(error);
          }
        });
      return () => abort.abort();
    });
  }

  /**
   * Someone signed in in another tab, or the cookie now belongs to someone else: this tab must not go
   * on with an identity the user did not choose here. It drops its session and goes back to the home,
   * where signing in is needed again, unless the browser remembers the new session ("remember me"),
   * as for any new tab. Without asking the server to log out and without removing what is shared by
   * the whole browser (the remembered mark, the session name): they belong to the other session.
   * Only the mark of this tab goes, so that reloading it does not open the other session.
   */
  private leaveHere(): void {
    this.changeHands();
    this.session.set(null);
    this.sessionName = null;
    this.forgetTab();
    void this.router.navigateByUrl('/');
  }

  private forgetTab(): void {
    this.sessionStorage()?.removeItem(SIGNED_IN_KEY);
    this.sessionStorage()?.removeItem(STRIPE_CONNECT_STATE_KEY);
  }

  /** A refresh still running belongs to the session before: the next one asks again. */
  private changeHands(): void {
    this.generation++;
    this.refreshing = null;
  }

  private forgetLogin(): void {
    this.sessionStorage()?.removeItem(SIGNED_IN_KEY);
    this.localStorage()?.removeItem(SIGNED_IN_KEY);
  }

  /** Undefined when storage is blocked (e.g. private mode). */
  private localStorage(): Storage | undefined {
    try {
      return this.window?.localStorage;
    } catch {
      return;
    }
  }

  /** Undefined when storage is blocked (e.g. private mode). */
  private sessionStorage(): Storage | undefined {
    try {
      return this.window?.sessionStorage;
    } catch {
      return;
    }
  }

  private readonly otherTabMessage = ({ data }: MessageEvent<Partial<TabMessage>>): void => {
    if (!this.isAuthenticated() || !data.session) {
      return;
    }
    // Messages arrive later than the calls on the cookie: a sign-in counts only while its session
    // still owns the cookie, or an older one could make a newer session leave.
    const owner = this.cookieOwner();
    if (data.isLogout === true && data.session === this.sessionName) {
      this.expire();
    } else if (
      data.isLogout === false &&
      data.session !== this.sessionName &&
      (!owner || owner === data.session)
    ) {
      this.leaveHere();
    }
  };

  ngOnDestroy(): void {
    this.channel?.removeEventListener('message', this.otherTabMessage);
    this.channel?.close();
  }
}

function sameUser(a: AuthUser | null, b: AuthUser | null): boolean {
  return (
    a === b || (!!a && !!b && a.id === b.id && a.role === b.role && a.propertyId === b.propertyId)
  );
}

/** 401 from refresh or logout: the server has no valid session for this browser any more. */
function isSessionOver(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 401;
}
