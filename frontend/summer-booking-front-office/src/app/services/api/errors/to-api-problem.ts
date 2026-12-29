import { HttpErrorResponse } from '@angular/common/http';
import { ServiceLimitRule } from '../../../entities/enums/service-limit-rule';
import {
  ApiFieldError,
  ApiProblem,
  ApiProblemArgs,
  ApiServiceLimit,
  ApiSpotConflict,
  FRONTEND_ERROR_CODES,
  MAX_SPOT_CONFLICTS,
} from '../../../entities/errors/api-problem';

const CODE = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;
const MAX_CODE_LENGTH = 100;
const ARG_NAME = /^[A-Za-z0-9_]{1,50}$/;
const MAX_ARG_LENGTH = 200;
const MAX_ARG_ITEMS = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TRACE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const MAX_TEXT_LENGTH = 300;
const MAX_FIELD_ERRORS = 50;
const MAX_SERVICE_LIMITS = 50;
/** Statuses the infrastructure (proxy, CDN) answers when our backend cannot. */
const UNAVAILABLE_STATUSES = [502, 503, 504];

/**
 * Turns any error of a call to our API into an `ApiProblem`: the backend's Problem Details with its
 * `code`, or a frontend code when the error does not come from the backend (`FRONTEND_ERROR_CODES`).
 * What the server sends is never trusted as it is: only well-formed fields are kept, and a missing or
 * malformed `code` counts as an answer in another format. So a code is always safe as a translation
 * key and its args as message values.
 */
export function toApiProblem(error: unknown): ApiProblem {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: 0, code: FRONTEND_ERROR_CODES.client };
  }
  if (error.status === 0) {
    return { status: 0, code: FRONTEND_ERROR_CODES.network };
  }

  const body: unknown = error.error;
  if (!isRecord(body) || !isCode(body['code'])) {
    const code = UNAVAILABLE_STATUSES.includes(error.status)
      ? FRONTEND_ERROR_CODES.unavailable
      : FRONTEND_ERROR_CODES.unexpected;
    return { status: error.status, code };
  }

  const args = readArgs(body['args']);
  const errors = readFieldErrors(body['errors']);
  const conflicts = readSpotConflicts(body['args']);
  const limits = readServiceLimits(body['args']);
  const traceId = body['traceId'];
  const type = readText(body['type']);
  const title = readText(body['title']);
  return {
    // The status of the answer is the real one, whatever the body says.
    status: error.status,
    code: body['code'],
    ...(args && { args }),
    ...(errors && { errors }),
    ...(conflicts && { conflicts }),
    ...(limits && { limits }),
    ...(typeof traceId === 'string' && TRACE_ID.test(traceId) && { traceId }),
    ...(type && { type }),
    ...(title && { title }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCode(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_CODE_LENGTH && CODE.test(value);
}

function readArgs(value: unknown): ApiProblemArgs | undefined {
  if (!isRecord(value)) {
    return;
  }
  const entries = Object.entries(value)
    .map(([name, arg]) => [name, readArg(arg)] as const)
    .filter(
      ([name, arg]) =>
        ARG_NAME.test(name) &&
        (typeof arg === 'string' || (typeof arg === 'number' && Number.isFinite(arg))),
    );
  return entries.length ? (Object.fromEntries(entries) as ApiProblemArgs) : undefined;
}

function readArg(arg: unknown): unknown {
  if (isPlainList(arg)) {
    return listText(arg);
  }
  return typeof arg === 'string' ? cutText(arg) : arg;
}

/** A text too long for the message ends with …. */
export function cutText(text: string): string {
  return text.length <= MAX_ARG_LENGTH ? text : `${text.slice(0, MAX_ARG_LENGTH - 1)}…`;
}

function isPlainList(value: unknown): value is readonly string[] | readonly number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    (value.every((item) => typeof item === 'string') ||
      value.every((item) => Number.isFinite(item)))
  );
}

/**
 * A list of names or numbers as one text for the message (`A, B, C`): the first 20, cut with … when
 * too long.
 */
function listText(items: readonly string[] | readonly number[]): string {
  const shown = items.slice(0, MAX_ARG_ITEMS).join(', ');
  return cutText(items.length > MAX_ARG_ITEMS ? `${shown}, …` : shown);
}

function readFieldErrors(value: unknown): readonly ApiFieldError[] | undefined {
  if (!Array.isArray(value)) {
    return;
  }
  const errors = value
    .filter(
      (item): item is Record<string, unknown> =>
        isRecord(item) && readText(item['field']) !== undefined && isCode(item['code']),
    )
    .slice(0, MAX_FIELD_ERRORS)
    .map((item) => {
      const args = readArgs(item['args']);
      return {
        field: item['field'] as string,
        code: item['code'] as string,
        ...(args && { args }),
      };
    });
  return errors.length ? errors : undefined;
}

function readSpotConflicts(args: unknown): readonly ApiSpotConflict[] | undefined {
  const list = isRecord(args) ? args['conflicts'] : undefined;
  if (!Array.isArray(list)) {
    return;
  }
  const conflicts = list.slice(0, MAX_SPOT_CONFLICTS).flatMap((item: unknown) => {
    const spotId = isRecord(item) && readText(item['spotId']);
    const label = isRecord(item) && readText(item['label']);
    const day = isRecord(item) && item['day'];
    return spotId && label && isDay(day) ? [{ spotId, label: cutText(label), day }] : [];
  });
  return conflicts.length ? conflicts : undefined;
}

function readServiceLimits(args: unknown): readonly ApiServiceLimit[] | undefined {
  const list = isRecord(args) ? args['violations'] : undefined;
  if (!Array.isArray(list)) {
    return;
  }
  const limits = list.slice(0, MAX_SERVICE_LIMITS).flatMap((item: unknown) => {
    const name = isRecord(item) && readText(item['name']);
    const day = isRecord(item) && item['date'];
    return isRecord(item) && name && isDay(day)
      ? [
          {
            name: cutText(name),
            day,
            rule:
              Object.values(ServiceLimitRule).find((rule) => rule === item['rule']) ??
              ServiceLimitRule.Other,
            limit: readNumber(item['limit']),
            requested: readNumber(item['requested']),
          },
        ]
      : [];
  });
  return limits.length ? limits : undefined;
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isDay(value: unknown): value is string {
  return typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(value));
}

function readText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_TEXT_LENGTH
    ? value
    : undefined;
}
