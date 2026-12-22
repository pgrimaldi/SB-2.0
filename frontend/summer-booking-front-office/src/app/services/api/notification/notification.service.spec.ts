import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { SummaryTemplate } from '../../../entities/bookings/summary-template';
import { HttpMethod } from '../../../entities/enums/http-method';
import { SmtpSecurity } from '../../../entities/enums/smtp-security';
import { ContactSupportRequest } from '../../../entities/settings/contact-support/contact-support-request';
import { EmailConfigurationRequest } from '../../../entities/settings/email-configuration/email-configuration-request';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  const REQUEST: EmailConfigurationRequest = {
    ...new EmailConfigurationRequest(),
    fromEmail: 'prenotazioni@lido-demo.example',
    smtpPort: 587,
    security: SmtpSecurity.StartTls,
    testRecipients: ['prova@lido-demo.example'],
  };

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return {
      notification: TestBed.inject(NotificationService),
      controller: TestBed.inject(HttpTestingController),
    };
  };

  it('should save the email configuration with the version read in If-Match and give back the new one', () => {
    const { notification, controller } = setup();
    let version: string | null | undefined;

    notification.saveEmailConfiguration(REQUEST, 'v1').subscribe((saved) => (version = saved));

    const post = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/notification/save-email-configuration`,
    });
    expect(post.request.body).toEqual(REQUEST);
    expect(post.request.headers.get('If-Match')).toBe('"v1"');
    post.flush(null, { status: 204, statusText: 'No Content', headers: { ETag: '"v2"' } });
    expect(version).toBe('v2');
    controller.verify();
  });

  it('should ask for the templates of the summary of a booking without a body', () => {
    const { notification, controller } = setup();

    notification.summaryTemplateCombobox().subscribe();

    const post = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/notification/templates/summary-template-combobox`,
    });
    expect(post.request.body).toBeNull();
    controller.verify();
  });

  it('should send only the texts of a template of the summary, with the version read only when it changes', () => {
    const { notification, controller } = setup();
    const url = `${environment.apiBaseUrl}/notification/templates/summary-templates`;
    const texts = { title: 'Preventivo', subject: 'Il preventivo', body: 'Ciao @fullname' };
    const template: SummaryTemplate = {
      ...new SummaryTemplate(),
      ...texts,
      idTemplate: 't1',
      version: 'v1',
    };

    notification.addSummaryTemplate(template).subscribe();
    notification.updateSummaryTemplate('t1', template, 'v1').subscribe();

    const add = controller.expectOne({ method: HttpMethod.Post, url });
    expect(add.request.body).toEqual(texts);
    const update = controller.expectOne({ method: HttpMethod.Put, url: `${url}/t1` });
    expect(update.request.body).toEqual(texts);
    expect(update.request.headers.get('If-Match')).toBe('"v1"');
    controller.verify();
  });

  it('should read and delete the templates of the summary and choose the default one or none', () => {
    const { notification, controller } = setup();
    const url = `${environment.apiBaseUrl}/notification/templates`;

    notification.summaryTemplates().subscribe();
    notification.deleteSummaryTemplate('t1').subscribe();
    notification.setDefaultSummaryTemplate(null).subscribe();

    controller.expectOne({ method: HttpMethod.Get, url: `${url}/summary-templates` });
    controller.expectOne({ method: HttpMethod.Delete, url: `${url}/summary-templates/t1` });
    const choice = controller.expectOne({
      method: HttpMethod.Put,
      url: `${url}/default-summary-template`,
    });
    expect(choice.request.body).toEqual({ idTemplate: null });
    controller.verify();
  });

  it('should read the configuration and send the test email under the domain of the notifications', () => {
    const { notification, controller } = setup();

    notification.emailConfiguration().subscribe();
    notification.sendTestEmail(REQUEST).subscribe();

    controller.expectOne({
      method: HttpMethod.Get,
      url: `${environment.apiBaseUrl}/notification/email-configuration`,
    });
    const test = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/notification/send-test-email`,
    });
    expect(test.request.body).toEqual(REQUEST);
    expect(test.request.headers.has('If-Match')).toBe(false);
    controller.verify();
  });

  it('should read the support contacts and send the message to the support', () => {
    const { notification, controller } = setup();
    const contact: ContactSupportRequest = {
      ...new ContactSupportRequest(),
      firstName: 'Anna',
      message: 'Vorrei informazioni.',
    };

    notification.supportInfo().subscribe();
    notification.contactSupport(contact).subscribe();

    controller.expectOne({
      method: HttpMethod.Get,
      url: `${environment.apiBaseUrl}/notification/support/info`,
    });
    const post = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/notification/support/contact`,
    });
    expect(post.request.body).toEqual(contact);
    controller.verify();
  });
});
