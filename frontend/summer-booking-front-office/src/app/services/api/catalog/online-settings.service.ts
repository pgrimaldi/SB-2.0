import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { BookingLimitRule } from '../../../entities/settings/online-booking-configuration/booking-limit-rule';
import { LegendItem } from '../../../entities/settings/online-booking-configuration/legend-item';
import { OnlineBookingOptions } from '../../../entities/settings/online-booking-configuration/online-booking-options';
import { OnlineBookingOptionsUpdateRequest } from '../../../entities/settings/online-booking-configuration/online-booking-options-update-request';
import { OnlineBookingPeriod } from '../../../entities/settings/online-booking-configuration/online-booking-period';
import { OnlineBookingServicesOptions } from '../../../entities/settings/online-booking-configuration/online-booking-services-options';
import { OnlineBookingServicesOptionsUpdateRequest } from '../../../entities/settings/online-booking-configuration/online-booking-services-options-update-request';
import { onlyFieldsOf } from '../only-fields-of';
import { ifMatch, versionOf } from '../versions/version-headers';

@Injectable({ providedIn: 'root' })
export class OnlineSettingsService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/catalog/online-settings`;

  /** The address of the property on the public site, for the iframe code; null while it has none. */
  readonly propertySlug = (): Observable<string | null> =>
    this.httpClient.get<{ slug: string | null }>(this.endpoint).pipe(map(({ slug }) => slug));

  readonly onlineBookingOptions = (): Observable<OnlineBookingOptions> =>
    this.httpClient.get<OnlineBookingOptions>(this.endpoint).pipe(map(optionsOf));

  /** Every option, changed or not, with the limits and the legend. Gives back the new version. */
  readonly updateOnlineBookingOptions = (
    options: OnlineBookingOptionsUpdateRequest,
    version: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .put<OnlineBookingOptions>(this.endpoint, bodyOf(options), {
        headers: ifMatch(version),
        observe: 'response',
      })
      .pipe(map(versionOf));

  readonly onlineServicesOptions = (): Observable<OnlineBookingServicesOptions> =>
    this.httpClient
      .get<OnlineBookingServicesOptions>(`${this.endpoint}/services`)
      .pipe(map((answer) => onlyFieldsOf(OnlineBookingServicesOptions, answer)));

  /** Every option, changed or not. Gives back the new version. */
  readonly updateOnlineServicesOptions = (
    options: OnlineBookingServicesOptionsUpdateRequest,
    version: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .put<OnlineBookingServicesOptions>(
        `${this.endpoint}/services`,
        onlyFieldsOf(OnlineBookingServicesOptionsUpdateRequest, options),
        { headers: ifMatch(version), observe: 'response' },
      )
      .pipe(map(versionOf));
}

/** The backend sends and takes days (`2026-05-01`) and times with the seconds; the form wants midnight UTC and `HH:mm`. */
function optionsOf(answer: OnlineBookingOptions): OnlineBookingOptions {
  const options = onlyFieldsOf(OnlineBookingOptions, answer);
  // A field the server does not know would be saved empty: the reading fails instead.
  for (const field of Object.keys(new OnlineBookingOptionsUpdateRequest())) {
    if (options[field as keyof OnlineBookingOptions] === undefined) {
      throw new Error(`Missing ${field} in the online booking options.`);
    }
  }
  return {
    ...options,
    allowedPeriods: options.allowedPeriods.map((period) => ({
      startsOn: midnightOf(period.startsOn),
      endsOn: midnightOf(period.endsOn),
    })),
    stayLimits: options.stayLimits.map((rule) => ({
      ...onlyFieldsOf(BookingLimitRule, rule),
      startsOn: midnightOf(rule.startsOn),
      endsOn: midnightOf(rule.endsOn),
    })),
    morningFrom: timeOf(options.morningFrom),
    morningTo: timeOf(options.morningTo),
    afternoonFrom: timeOf(options.afternoonFrom),
    afternoonTo: timeOf(options.afternoonTo),
    afternoonConversionTime: timeOf(options.afternoonConversionTime),
  };
}

function bodyOf(options: OnlineBookingOptionsUpdateRequest): OnlineBookingOptionsUpdateRequest {
  return {
    ...onlyFieldsOf(OnlineBookingOptionsUpdateRequest, options),
    allowedPeriods: options.allowedPeriods.map((period) => ({
      ...onlyFieldsOf(OnlineBookingPeriod, period),
      startsOn: dayOf(period.startsOn),
      endsOn: dayOf(period.endsOn),
    })),
    stayLimits: options.stayLimits.map((rule) => ({
      ...onlyFieldsOf(BookingLimitRule, rule),
      startsOn: dayOf(rule.startsOn),
      endsOn: dayOf(rule.endsOn),
    })),
    legend: options.legend.map((item) => onlyFieldsOf(LegendItem, item)),
  };
}

function midnightOf(day: string | null): string | null {
  return day ? `${day.slice(0, 10)}T00:00:00.000Z` : null;
}

function dayOf(date: string | null): string | null {
  return date ? date.slice(0, 10) : null;
}

function timeOf(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}
