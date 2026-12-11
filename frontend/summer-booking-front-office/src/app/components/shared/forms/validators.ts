import {
  PathKind,
  SchemaPath,
  SchemaPathRules,
  ValidationError,
  validate,
} from '@angular/forms/signals';

export const GREATER_THAN_KIND = 'greater_than';

export interface GreaterThanError extends ValidationError {
  readonly kind: typeof GREATER_THAN_KIND;
  readonly limit: number;
}

export const REQUIRED_KIND = 'required';

export interface RequiredTextError extends ValidationError {
  readonly kind: typeof REQUIRED_KIND;
}

export const MIN_ITEMS_KIND = 'min_items';

export interface MinItemsError extends ValidationError {
  readonly kind: typeof MIN_ITEMS_KIND;
  readonly count: number;
}

export const MIN_LENGTH_KIND = 'min_length';

export interface MinLengthError extends ValidationError {
  readonly kind: typeof MIN_LENGTH_KIND;
  readonly min: number;
}

export const MISSING_DIGIT_KIND = 'missing_digit';

export interface MissingDigitError extends ValidationError {
  readonly kind: typeof MISSING_DIGIT_KIND;
}

export const MISSING_UPPERCASE_KIND = 'missing_uppercase';

export interface MissingUppercaseError extends ValidationError {
  readonly kind: typeof MISSING_UPPERCASE_KIND;
}

export const MISSING_LOWERCASE_KIND = 'missing_lowercase';

export interface MissingLowercaseError extends ValidationError {
  readonly kind: typeof MISSING_LOWERCASE_KIND;
}

export const OVERLAP_KIND = 'overlap';

export interface OverlapError extends ValidationError {
  readonly kind: typeof OVERLAP_KIND;
}

export const WEB_LINK_KIND = 'web_link';

export interface WebLinkError extends ValidationError {
  readonly kind: typeof WEB_LINK_KIND;
}

export const WEB_ADDRESS_KIND = 'web_address';

export interface WebAddressError extends ValidationError {
  readonly kind: typeof WEB_ADDRESS_KIND;
}

export const EMAIL_KIND = 'email';

export interface EmailError extends ValidationError {
  readonly kind: typeof EMAIL_KIND;
}

export const MAX_LENGTH_KIND = 'max_length';

export interface MaxLengthError extends ValidationError {
  readonly kind: typeof MAX_LENGTH_KIND;
  readonly max: number;
}

export const MAX_HTML_LENGTH_KIND = 'max_html_length';

export interface MaxHtmlLengthError extends ValidationError {
  readonly kind: typeof MAX_HTML_LENGTH_KIND;
  readonly max: number;
}

export const PHONE_DIGITS_KIND = 'phone_digits';

export interface PhoneDigitsError extends ValidationError {
  readonly kind: typeof PHONE_DIGITS_KIND;
}

export const PHONE_DIGITS_WITHOUT_PREFIX_KIND = 'phone_digits_without_prefix';

export interface PhoneDigitsWithoutPrefixError extends ValidationError {
  readonly kind: typeof PHONE_DIGITS_WITHOUT_PREFIX_KIND;
}

export const PHONE_MAX_LENGTH_KIND = 'phone_max_length';

export interface PhoneMaxLengthError extends ValidationError {
  readonly kind: typeof PHONE_MAX_LENGTH_KIND;
  readonly max: number;
}

export const TIME_BEFORE_END_KIND = 'time_before_end';

export interface TimeBeforeEndError extends ValidationError {
  readonly kind: typeof TIME_BEFORE_END_KIND;
}

export const TIME_AFTER_START_KIND = 'time_after_start';

export interface TimeAfterStartError extends ValidationError {
  readonly kind: typeof TIME_AFTER_START_KIND;
}

/** First and last day, at midnight UTC as ISO strings. */
export interface DayRange {
  startsOn: string | null;
  endsOn: string | null;
}

/** At least one day in common; a range without both of its days has none. */
export function rangesOverlap(first: DayRange, second: DayRange): boolean {
  if (!first.startsOn || !first.endsOn || !second.startsOn || !second.endsOn) {
    return false;
  }
  return (
    first.startsOn.slice(0, 10) <= second.endsOn.slice(0, 10) &&
    second.startsOn.slice(0, 10) <= first.endsOn.slice(0, 10)
  );
}

/** The same text as one of `others`, not minding capitals and the spaces at the ends (e.g. a name already used). */
export function isTextTaken(text: string | null, others: readonly (string | null)[]): boolean {
  const wanted = text?.trim().toLowerCase();
  return !!wanted && others.some((other) => other?.trim().toLowerCase() === wanted);
}

/** A range of days (the form itself, e.g. Dal / Al) that shares a day with one of `others`. */
export function noOverlap<T extends DayRange, TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<T, SchemaPathRules.Supported, TPathKind>,
  others: () => readonly DayRange[],
): void {
  validate(path, ({ value }): OverlapError | undefined =>
    others().some((other) => rangesOverlap(value(), other)) ? { kind: OVERLAP_KIND } : undefined,
  );
}

/** A list of ranges of days where one shares a day with another of the list. */
export function noOverlaps<T extends DayRange, TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<readonly T[], SchemaPathRules.Supported, TPathKind>,
): void {
  validate(path, ({ value }): OverlapError | undefined => {
    const ranges = value();
    const isClash = ranges.some((range, index) =>
      ranges.some((other, otherIndex) => otherIndex !== index && rangesOverlap(range, other)),
    );
    return isClash ? { kind: OVERLAP_KIND } : undefined;
  });
}

/** Unlike Angular's `required`, a text made only of spaces is empty too. */
export function requiredText<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
): void {
  validate(path, ({ value }): RequiredTextError | undefined =>
    value()?.trim() ? undefined : { kind: REQUIRED_KIND },
  );
}

/** A text that is not a full http or https address; an empty field is left to `requiredText`. */
export function webLink<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
): void {
  validate(path, ({ value }): WebLinkError | undefined => {
    const text = value()?.trim();
    return !text || isWebLink(text) ? undefined : { kind: WEB_LINK_KIND };
  });
}

/** A site or social page as the backend takes it (see `isWebAddress`). An empty field is valid. */
export function webAddress<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
): void {
  validate(path, ({ value }): WebAddressError | undefined => {
    const text = value()?.trim();
    return !text || isWebAddress(text) ? undefined : { kind: WEB_ADDRESS_KIND };
  });
}

/** The backend's check of a site or social page: an http or https link, also written without its scheme. */
export function isWebAddress(text: string): boolean {
  const address = withWebScheme(text);
  return address !== null && isWebLink(address);
}

/** As the backend saves a site or social page: written without a scheme, with `https://` in front. */
export function withWebScheme(text: string | null): string | null {
  const address = text?.trim();
  if (!address) {
    return null;
  }
  return address.includes(SCHEME_END)
    ? address
    : `${DEFAULT_WEB_SCHEME}${address.replace(LEADING_SLASHES, '')}`;
}

/** Like the backend: one `@`, neither first nor last. An empty field is left to `requiredText`. */
export function emailAddress<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
): void {
  validate(path, ({ value }): EmailError | undefined => {
    const email = value()?.trim();
    return !email || isEmailAddress(email) ? undefined : { kind: EMAIL_KIND };
  });
}

/** The backend's check of an email: one `@`, neither first nor last. */
export function isEmailAddress(text: string): boolean {
  const at = text.indexOf('@');
  return at > 0 && at < text.length - 1 && at === text.lastIndexOf('@');
}

/** Rich text (HTML) whose text, as the user sees it, is longer than `max` characters. */
export function maxRichTextLength<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
  max: number,
): void {
  validate(path, ({ value }): MaxLengthError | undefined =>
    visibleTextLength(value()) > max ? { kind: MAX_LENGTH_KIND, max } : undefined,
  );
}

/** Rich text (HTML) longer than `max` characters with its formatting, as the backend counts them. */
export function maxHtmlLength<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
  max: number,
): void {
  validate(path, ({ value }): MaxHtmlLengthError | undefined =>
    (value()?.length ?? 0) > max ? { kind: MAX_HTML_LENGTH_KIND, max } : undefined,
  );
}

/**
 * A phone number with something other than digits and spaces (the prefix has its own field), then
 * one longer than `maxLength` characters, spaces included.
 */
export function phoneNumber<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
  maxLength: number,
): void {
  validate(path, ({ value }) => phoneError(value(), maxLength, { kind: PHONE_DIGITS_KIND }));
}

/** The same rules, for a phone number with no prefix field beside it: its text asks for no `+`. */
export function phoneNumberWithoutPrefix<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
  maxLength: number,
): void {
  validate(path, ({ value }) =>
    phoneError(value(), maxLength, { kind: PHONE_DIGITS_WITHOUT_PREFIX_KIND }),
  );
}

/**
 * A start and an end time (`HH:mm`): when both are set, the end must come after the start (the same
 * time is an error). Each field gets its own error, so the message shows under the one the user
 * changed.
 */
export function timeRange<TPathKind extends PathKind = PathKind.Root>(
  start: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
  end: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
): void {
  validate(start, ({ value, valueOf }): TimeBeforeEndError | undefined =>
    isNotLater(valueOf(end), value()) ? { kind: TIME_BEFORE_END_KIND } : undefined,
  );
  validate(end, ({ value, valueOf }): TimeAfterStartError | undefined =>
    isNotLater(value(), valueOf(start)) ? { kind: TIME_AFTER_START_KIND } : undefined,
  );
}

function isNotLater(time: string | null, other: string | null): boolean {
  return !!time && !!other && time <= other;
}

function phoneError<TDigitsError extends ValidationError>(
  value: string | null,
  maxLength: number,
  digitsError: TDigitsError,
): TDigitsError | PhoneMaxLengthError | undefined {
  const number = value ?? '';
  if (!/^[0-9 ]*$/.test(number)) {
    return digitsError;
  }
  return number.length > maxLength ? { kind: PHONE_MAX_LENGTH_KIND, max: maxLength } : undefined;
}

/** `DOMParser` builds an inert document: nothing in the HTML runs or loads. */
function visibleTextLength(html: string | null): number {
  return html
    ? (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').length
    : 0;
}

const SCHEME_END = ':';
const DEFAULT_WEB_SCHEME = 'https://';
const LEADING_SLASHES = /^\/+/;

function isWebLink(text: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(text).protocol);
  } catch {
    return false;
  }
}

/** Unlike Angular's `min`, an empty field is an error too: "greater than 0" also means "required". */
export function greaterThan<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<number | null, SchemaPathRules.Supported, TPathKind>,
  limit: number,
): void {
  validate(path, ({ value }): GreaterThanError | undefined => {
    const number = value();
    return number !== null && number > limit ? undefined : { kind: GREATER_THAN_KIND, limit };
  });
}

/** A list with fewer than `count` items, e.g. a voucher without validity periods. */
export function minItems<TItem, TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<readonly TItem[], SchemaPathRules.Supported, TPathKind>,
  count: number,
): void {
  validate(path, ({ value }): MinItemsError | undefined =>
    value().length >= count ? undefined : { kind: MIN_ITEMS_KIND, count },
  );
}

/**
 * A password with at least `minLength` characters, an uppercase letter, a lowercase letter and a
 * digit, in this order of errors. An empty field is left to `requiredText`.
 */
export function passwordRules<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string | null, SchemaPathRules.Supported, TPathKind>,
  minLength: number,
): void {
  validate(path, ({ value }): MinLengthError | undefined => {
    const password = value();
    return !password || password.length >= minLength
      ? undefined
      : { kind: MIN_LENGTH_KIND, min: minLength };
  });
  validate(path, ({ value }): MissingUppercaseError | undefined =>
    !value() || /\p{Lu}/u.test(value() ?? '') ? undefined : { kind: MISSING_UPPERCASE_KIND },
  );
  validate(path, ({ value }): MissingLowercaseError | undefined =>
    !value() || /\p{Ll}/u.test(value() ?? '') ? undefined : { kind: MISSING_LOWERCASE_KIND },
  );
  validate(path, ({ value }): MissingDigitError | undefined =>
    !value() || /\p{Nd}/u.test(value() ?? '') ? undefined : { kind: MISSING_DIGIT_KIND },
  );
}
