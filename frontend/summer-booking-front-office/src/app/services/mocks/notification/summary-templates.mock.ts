import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import {
  sameText,
  sameTextIgnoringCase,
  trimmedText,
} from '../../../components/shared/forms/text-comparison';
import { SaveSummaryTemplateRequest } from '../../../entities/bookings/save-summary-template-request';
import {
  MAX_SUMMARY_TEMPLATE_BODY_LENGTH,
  MAX_SUMMARY_TEMPLATE_SUBJECT_LENGTH,
  MAX_SUMMARY_TEMPLATE_TITLE_LENGTH,
  SummaryTemplate,
} from '../../../entities/bookings/summary-template';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { naturalOrder } from '../catalog/service-tables.mock';
import { MockFieldError, problem } from '../errors/problem.mock';
import { versionConflict, versionOf } from '../versions/versions.mock';

type TemplateRow = Omit<SummaryTemplate, 'version'>;

const SUMMARY_TEMPLATES_PATH = '/summary-templates/';
const MAX_LENGTHS: Readonly<Record<keyof SaveSummaryTemplateRequest, number>> = {
  title: MAX_SUMMARY_TEMPLATE_TITLE_LENGTH,
  subject: MAX_SUMMARY_TEMPLATE_SUBJECT_LENGTH,
  body: MAX_SUMMARY_TEMPLATE_BODY_LENGTH,
};

/** The template of Summer Booking: in the dropdown, but nobody can change it. */
const PLATFORM_TEMPLATE: ComboboxItem = {
  id: '6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c01',
  value: 'Default',
};
let templates: TemplateRow[] = [
  {
    idTemplate: '6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c02',
    title: 'Codice prenotazione',
    subject: 'Il codice della tua prenotazione',
    body: 'Ciao @fullname,\nla tua postazione è @location.\n\n@date',
    isDefault: false,
  },
  {
    idTemplate: '6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03',
    title: 'Preventivo',
    subject: 'Il tuo preventivo',
    body: 'Ciao @fullname,\necco il preventivo.\n\n@date\n\nPacchetto:\n@package\n\nTotale: @total',
    isDefault: false,
  },
  {
    idTemplate: '6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c04',
    title: 'Riepilogo 1',
    subject: 'La tua prenotazione è confermata',
    body:
      'Ciao @fullname,\n\nLa tua prenotazione è confermata.\n\n@date\n\nPacchetto:\n@package\n\n' +
      'Saldo finale: @finalbalance\nAcconto: @deposit\nPagamenti: @payments\n' +
      'Resta da pagare: @remainstobepaid\n\n' +
      'Per maggiori informazioni contatta direttamente la struttura,\n' +
      'il numero di telefono è: @phonenumber',
    isDefault: false,
  },
];

/**
 * `POST /api/notification/templates/summary-template-combobox`: first the default template of the
 * property, then the one of Summer Booking and the others by title.
 */
export const summaryTemplateComboboxMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const itemsOf = (isDefault: boolean): ComboboxItem[] =>
    byTitle()
      .filter((template) => template.isDefault === isDefault)
      .map(({ idTemplate, title }) => ({ id: idTemplate ?? '', value: title ?? '' }));
  const body = [...itemsOf(true), PLATFORM_TEMPLATE, ...itemsOf(false)];
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(150));
};

/** `GET /api/notification/templates/summary-templates`: the templates of the property by title. */
export const summaryTemplatesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body: SummaryTemplate[] = byTitle().map((template) => ({
    ...template,
    version: versionOf(textsOf(template)),
  }));
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(300));
};

/**
 * `POST /api/notification/templates/summary-templates`. 400 with the errors of the fields, 409
 * `notification.template_title_taken` on a title already used, without telling capitals apart.
 */
export const addSummaryTemplateMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const texts = textsOf(request.body as SaveSummaryTemplateRequest);
  const refusal = textsError(request, texts);
  if (refusal) {
    return refusal;
  }
  templates.push({ idTemplate: crypto.randomUUID(), ...texts, isDefault: false });
  return of(new HttpResponse({ status: 201, url: request.url })).pipe(delay(600));
};

/**
 * `PUT /api/notification/templates/summary-templates/{id}`: the errors of the add, then 404
 * `notification.template_not_found` and 409 `resource.version_conflict`. The default stays as it is.
 */
export const updateSummaryTemplateMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const template = templateOf(request);
  if (!template) {
    return problem(request, 404, ApiErrorCode.NotificationTemplateNotFound);
  }
  const texts = textsOf(request.body as SaveSummaryTemplateRequest);
  const refusal =
    textsError(request, texts, template) ?? versionConflict(request, textsOf(template));
  if (refusal) {
    return refusal;
  }
  Object.assign(template, texts);
  return of(new HttpResponse({ status: 204, url: request.url })).pipe(delay(600));
};

/** `DELETE /api/notification/templates/summary-templates/{id}`: the default one too. */
export const deleteSummaryTemplateMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const deleted = templateOf(request);
  if (!deleted) {
    return problem(request, 404, ApiErrorCode.NotificationTemplateNotFound);
  }
  templates = templates.filter((template) => template !== deleted);
  return of(new HttpResponse({ status: 204, url: request.url })).pipe(delay(600));
};

/** `PUT /api/notification/templates/default-summary-template` with `idTemplate`, `null` for none. */
export const setDefaultSummaryTemplateMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const idDefault = (request.body as { idTemplate?: string | null } | null)?.idTemplate ?? null;
  if (idDefault && !templates.some(({ idTemplate }) => idTemplate === idDefault)) {
    return problem(request, 404, ApiErrorCode.NotificationTemplateNotFound);
  }
  for (const template of templates) {
    template.isDefault = template.idTemplate === idDefault;
  }
  return of(new HttpResponse({ status: 204, url: request.url })).pipe(delay(400));
};

function byTitle(): TemplateRow[] {
  return [...templates].sort((first, second) => naturalOrder(first.title, second.title));
}

function templateOf(request: HttpRequest<unknown>): TemplateRow | undefined {
  const [, id = ''] = request.url.split(SUMMARY_TEMPLATES_PATH);
  return templates.find(({ idTemplate }) => sameText(idTemplate, decodeURIComponent(id)));
}

function textsOf({ title, subject, body }: SaveSummaryTemplateRequest): SaveSummaryTemplateRequest {
  return { title: trimmedText(title), subject: trimmedText(subject), body: trimmedText(body) };
}

function textsError(
  request: HttpRequest<unknown>,
  texts: SaveSummaryTemplateRequest,
  edited?: TemplateRow,
): Observable<never> | null {
  const errors = (Object.keys(MAX_LENGTHS) as (keyof SaveSummaryTemplateRequest)[]).flatMap(
    (field): MockFieldError<keyof SaveSummaryTemplateRequest>[] => {
      const text = texts[field];
      const max = MAX_LENGTHS[field];
      if (text === null) {
        return [{ field, code: ApiErrorCode.ValidationRequired }];
      }
      return text.length > max
        ? [{ field, code: ApiErrorCode.ValidationMaxLength, args: { max, min: 0 } }]
        : [];
    },
  );
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const isTitleTaken = templates.some(
    (template) => template !== edited && sameTextIgnoringCase(template.title, texts.title),
  );
  return isTitleTaken ? problem(request, 409, ApiErrorCode.NotificationTemplateTitleTaken) : null;
}
