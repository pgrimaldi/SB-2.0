import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SaveSummaryTemplateRequest } from '../../../entities/bookings/save-summary-template-request';
import { SummaryTemplate } from '../../../entities/bookings/summary-template';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { ContactSupportRequest } from '../../../entities/settings/contact-support/contact-support-request';
import { SupportInfo } from '../../../entities/settings/contact-support/support-info';
import { EmailConfigurationData } from '../../../entities/settings/email-configuration/email-configuration-data';
import { EmailConfigurationRequest } from '../../../entities/settings/email-configuration/email-configuration-request';
import { onlyFieldsOf } from '../only-fields-of';
import { ifMatch, versionOf } from '../versions/version-headers';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/notification`;

  readonly emailConfiguration = (): Observable<EmailConfigurationData> =>
    this.httpClient.get<EmailConfigurationData>(`${this.endpoint}/email-configuration`);

  /** The backend sends a test email with these settings. Answers 204 with no body. */
  readonly sendTestEmail = (request: EmailConfigurationRequest): Observable<void> =>
    this.httpClient.post<void>(
      `${this.endpoint}/send-test-email`,
      onlyFieldsOf(EmailConfigurationRequest, request),
    );

  /** Answers 204 with no body and the new version. */
  readonly saveEmailConfiguration = (
    request: EmailConfigurationRequest,
    version: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .post<void>(
        `${this.endpoint}/save-email-configuration`,
        onlyFieldsOf(EmailConfigurationRequest, request),
        { headers: ifMatch(version), observe: 'response' },
      )
      .pipe(map(versionOf));

  /** The templates of the summary of a booking, the one to choose at the start first. */
  readonly summaryTemplateCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(
      `${this.endpoint}/templates/summary-template-combobox`,
      null,
    );

  /** The templates of the property, whole: the one of Summer Booking ("Default") is not there. */
  readonly summaryTemplates = (): Observable<SummaryTemplate[]> =>
    this.httpClient.get<SummaryTemplate[]>(`${this.endpoint}/templates/summary-templates`);

  /** Answers 201 with no body. */
  readonly addSummaryTemplate = (request: SaveSummaryTemplateRequest): Observable<void> =>
    this.httpClient.post<void>(
      `${this.endpoint}/templates/summary-templates`,
      onlyFieldsOf(SaveSummaryTemplateRequest, request),
    );

  /** Answers 204 with no body. */
  readonly updateSummaryTemplate = (
    idTemplate: string,
    request: SaveSummaryTemplateRequest,
    version: string | null,
  ): Observable<void> =>
    this.httpClient.put<void>(
      `${this.endpoint}/templates/summary-templates/${encodeURIComponent(idTemplate)}`,
      onlyFieldsOf(SaveSummaryTemplateRequest, request),
      { headers: ifMatch(version) },
    );

  /** Answers 204 with no body. */
  readonly deleteSummaryTemplate = (idTemplate: string): Observable<void> =>
    this.httpClient.delete<void>(
      `${this.endpoint}/templates/summary-templates/${encodeURIComponent(idTemplate)}`,
    );

  /** The only default template of the property, `null` for none. Answers 204 with no body. */
  readonly setDefaultSummaryTemplate = (idTemplate: string | null): Observable<void> =>
    this.httpClient.put<void>(`${this.endpoint}/templates/default-summary-template`, {
      idTemplate,
    });

  readonly supportInfo = (): Observable<SupportInfo> =>
    this.httpClient.get<SupportInfo>(`${this.endpoint}/support/info`);

  /** The backend sends the message to the support team. Answers 204 with no body. */
  readonly contactSupport = (request: ContactSupportRequest): Observable<void> =>
    this.httpClient.post<void>(
      `${this.endpoint}/support/contact`,
      onlyFieldsOf(ContactSupportRequest, request),
    );
}
