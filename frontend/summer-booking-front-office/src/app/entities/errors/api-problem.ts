import { ServiceLimitRule } from '../enums/service-limit-rule';
import { ApiErrorCode } from './api-error-codes';

/**
 * Values for the placeholders of an error message, e.g. `{ umbrellaId: '42', date: '2026-08-01' }`:
 * raw values (ISO 8601 dates, numbers, `currency` codes) that the translation formats.
 */
export type ApiProblemArgs = Readonly<Record<string, string | number>>;

export interface ApiFieldError {
  readonly field: string;
  /** Also the translation key under `error.`. */
  readonly code: string;
  readonly args?: ApiProblemArgs;
}

/** As many as the backend sends at most. */
export const MAX_SPOT_CONFLICTS = 50;

/** A day on which a spot asked for is taken. */
export interface ApiSpotConflict {
  readonly spotId: string;
  readonly label: string;
  readonly day: string;
}

/** A limit that a booking goes past, of a service or of the stock of an article. */
export interface ApiServiceLimit {
  readonly name: string;
  readonly day: string;
  readonly rule: ServiceLimitRule;
  readonly limit: number | null;
  readonly requested: number | null;
}

/**
 * `code` is the translation key under `error.` (e.g. `auth.invalid_credentials` →
 * `error.auth.invalid_credentials`): no conversion in between. `title` and `type` are for developers
 * and logs only, never shown to the user.
 */
export interface ApiProblem {
  /** 0 when there was no answer (no connection). */
  readonly status: number;
  readonly code: string;
  readonly args?: ApiProblemArgs;
  readonly errors?: readonly ApiFieldError[];
  /** With `booking.spot_unavailable`, unless the spot was taken during the saving itself. */
  readonly conflicts?: readonly ApiSpotConflict[];
  /** With `booking.service_capacity_exceeded`: who saves may confirm. */
  readonly limits?: readonly ApiServiceLimit[];
  readonly traceId?: string;
  readonly type?: string;
  readonly title?: string;
}

/** Codes the frontend gives to errors that come without a backend `code`. */
export const FRONTEND_ERROR_CODES = {
  /** No answer at all: the network is down or the server cannot be reached. */
  network: 'network.unavailable',
  /** 502, 503 or 504 from the infrastructure (proxy, CDN) instead of our backend. */
  unavailable: 'server.unavailable',
  /** Any other answer that is not our error format (e.g. an HTML page). */
  unexpected: ApiErrorCode.ServerUnexpected,
  /** An error raised in the browser, not by a call. */
  client: 'client.unexpected',
  /** The account signs in with two-step verification, not handled by the app yet. */
  twoFactor: 'client.two_factor_unsupported',
  /** Sign-in refused after too many attempts: the seconds still to wait, counted down. */
  loginWait: 'client.login_wait',
  /** Sign-in refused after too many wrong or asked codes of the second step: the seconds still to wait. */
  codeWait: 'client.code_wait',
} as const;

/** The `args` of a 429 with the seconds to wait before trying again. */
export const RETRY_AFTER_SECONDS_ARG = 'retryAfterSeconds';
