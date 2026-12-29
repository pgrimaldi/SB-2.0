import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, asyncScheduler, observeOn, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { SummaryTemplate } from '../../../../../entities/bookings/summary-template';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { NotificationService } from '../../../../../services/api/notification/notification.service';
import { ReservationSendSummaryPopup } from '../reservation-send-summary-popup/reservation-send-summary-popup';

@Component({
  imports: [ReservationSendSummaryPopup],
  template: `<app-reservation-send-summary-popup [pathIcon]="closeIcon" [(open)]="open" />`,
})
class SendSummaryPopupHost {
  readonly open = signal(true);
  readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'];
}

describe('ReservationSummaryTemplates', () => {
  const QUOTE: SummaryTemplate = {
    idTemplate: 't1',
    title: 'Preventivo',
    subject: 'Il tuo preventivo',
    body: 'Ciao @fullname',
    isDefault: true,
    version: 'v1',
  };
  const RECAP: SummaryTemplate = {
    ...QUOTE,
    idTemplate: 't2',
    title: 'Riepilogo 1',
    isDefault: false,
    version: 'v2',
  };

  const refusal = (status: number, code: ApiErrorCode): Observable<never> =>
    throwError(() => new HttpErrorResponse({ status, error: { status, code } }));
  const done = (): Observable<void> => of(undefined).pipe(observeOn(asyncScheduler));

  const setup = async ({ isReadOnly = false } = {}) => {
    const notifications = {
      summaryTemplateCombobox: vi.fn(() => of([{ id: 't1', value: 'Preventivo' }])),
      summaryTemplates: vi.fn(() => of([QUOTE, RECAP])),
      addSummaryTemplate: vi.fn(done),
      updateSummaryTemplate: vi.fn(done),
      deleteSummaryTemplate: vi.fn(done),
      setDefaultSummaryTemplate: vi.fn(done),
    };
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: NotificationService, useValue: notifications },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
        { provide: PermissionBehaviour, useValue: { isDenied: () => signal(isReadOnly) } },
        {
          provide: ReservationDetailBehaviour,
          useValue: { reservation: signal(null), hasUnsavedChanges: signal(false) },
        },
      ],
    });
    const fixture = TestBed.createComponent(SendSummaryPopupHost);
    await fixture.whenStable();
    const all = <T extends HTMLElement>(selector: string) => [
      ...document.querySelectorAll<T>(selector),
    ];
    const settle = async () => {
      // Two turns: the first lets a call start, the second its answer arrive.
      await new Promise((resolve) => setTimeout(resolve));
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const click = async (selector: string, index = 0) => {
      all(selector).at(index)!.click();
      await settle();
    };
    const fields = () =>
      all<HTMLInputElement | HTMLTextAreaElement>(
        '.reservation__summary__templates__fields :is(input, textarea)',
      );
    const type = async (...texts: string[]) => {
      texts.forEach((text, index) => {
        fields()[index].value = text;
        fields()[index].dispatchEvent(new Event('input'));
      });
      await fixture.whenStable();
    };
    const values = () => fields().map(({ value }) => value);
    const defaults = () =>
      all<HTMLInputElement>('.reservation__summary__templates__item input').map(
        ({ checked }) => checked,
      );
    await click(SET_TEMPLATES);
    return { fixture, notifications, all, settle, click, type, values, defaults };
  };

  const SET_TEMPLATES = '.reservation__send__summary__popup__templates app-button button';
  /** Pencil and bin of every row, one after the other. */
  const ROW_ICONS = '.reservation__summary__templates__icon button';
  const DEFAULTS = '.reservation__summary__templates__item input';
  const FORM_BUTTONS = '.reservation__summary__templates__buttons button';
  const SAVE = 1;
  const CLOSE = '.popup__frame__close';

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should save a new template, empty the form, read the list again and say it is saved', async () => {
    const { notifications, all, click, type, values } = await setup();

    await type('Codice', 'Il tuo codice');
    expect(all<HTMLButtonElement>(FORM_BUTTONS)[SAVE].disabled).toBe(true);
    await type('Codice', 'Il tuo codice', 'Ciao');
    await click(FORM_BUTTONS, SAVE);

    expect(notifications.addSummaryTemplate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: 'Codice', subject: 'Il tuo codice', body: 'Ciao' }),
    );
    expect(values()).toEqual(['', '', '']);
    expect(notifications.summaryTemplates).toHaveBeenCalledTimes(2);
    expect(document.querySelector('.centered__message__popup')).not.toBeNull();
  });

  it('should save the template of the pencil with its version, or keep it with the error under the title already used', async () => {
    const { notifications, all, click, type, values } = await setup();

    await click(ROW_ICONS, 2);
    expect(values()).toEqual(['Riepilogo 1', 'Il tuo preventivo', 'Ciao @fullname']);
    await type('Preventivo');
    notifications.updateSummaryTemplate.mockReturnValueOnce(
      refusal(409, ApiErrorCode.NotificationTemplateTitleTaken),
    );
    await click(FORM_BUTTONS, SAVE);
    expect(values()[0]).toBe('Preventivo');
    expect(all('.reservation__summary__templates__fields p')).toHaveLength(1);

    await type('Riepilogo 2');
    await click(FORM_BUTTONS, SAVE);
    expect(notifications.updateSummaryTemplate).toHaveBeenLastCalledWith(
      't2',
      expect.objectContaining({ title: 'Riepilogo 2' }),
      'v2',
    );
    expect(values()).toEqual(['', '', '']);
  });

  it('should read the templates again when somebody else changed the one being saved', async () => {
    const { notifications, click, type, values } = await setup();
    notifications.updateSummaryTemplate.mockReturnValueOnce(
      refusal(409, ApiErrorCode.ResourceVersionConflict),
    );

    await click(ROW_ICONS);
    await type('Preventivo 2');
    await click(FORM_BUTTONS, SAVE);

    expect(document.querySelector('.table__error__popup')).not.toBeNull();
    expect(values()).toEqual(['', '', '']);
    expect(notifications.summaryTemplates).toHaveBeenCalledTimes(2);
  });

  it('should save the default template at once, one or none, and go back to the one before after an error', async () => {
    const { notifications, click, defaults } = await setup();
    expect(defaults()).toEqual([true, false]);

    await click(DEFAULTS, 1);
    expect(defaults()).toEqual([false, true]);
    await click(DEFAULTS, 1);
    expect(defaults()).toEqual([false, false]);
    expect(notifications.setDefaultSummaryTemplate.mock.calls).toEqual([['t2'], [null]]);

    notifications.setDefaultSummaryTemplate.mockReturnValueOnce(
      refusal(500, ApiErrorCode.ServerUnexpected).pipe(observeOn(asyncScheduler)),
    );
    await click(DEFAULTS);
    expect(defaults()).toEqual([false, false]);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
  });

  it('should have only the button to leave the template of the pencil, asking before losing what was typed', async () => {
    const { all, settle, click, type, values } = await setup();
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);
    const icons = () => all<HTMLImageElement>(`${ROW_ICONS} img`).map(({ src }) => src);
    const pencil = icons()[0];

    await click(ROW_ICONS);
    expect(icons()).toHaveLength(3);
    expect(icons()).not.toContain(pencil);
    await click(ROW_ICONS);
    expect(unsaved.asking()).toBe(false);
    expect(values()).toEqual(['', '', '']);
    expect(icons().filter((icon) => icon === pencil)).toHaveLength(2);

    await click(ROW_ICONS);
    await type('Preventivo 2');
    await click(ROW_ICONS);
    unsaved.answer(false);
    await settle();
    expect(values()[0]).toBe('Preventivo 2');
    await click(ROW_ICONS);
    unsaved.answer(true);
    await settle();
    expect(values()).toEqual(['', '', '']);
  });

  it('should empty the form of another template with the default one, asking before losing what was typed', async () => {
    const { notifications, settle, click, type, values, defaults } = await setup();
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);

    await click(ROW_ICONS);
    await click(DEFAULTS);
    expect(values()[0]).toBe('Preventivo');

    await type('Preventivo 2');
    await click(DEFAULTS, 1);
    unsaved.answer(false);
    await settle();
    expect(values()[0]).toBe('Preventivo 2');
    expect(defaults()).toEqual([false, false]);
    expect(notifications.setDefaultSummaryTemplate).toHaveBeenCalledTimes(1);

    await click(DEFAULTS, 1);
    unsaved.answer(true);
    await settle();
    expect(values()).toEqual(['', '', '']);
    expect(defaults()).toEqual([false, true]);
  });

  it('should delete a template after the confirmation and empty the form that had it', async () => {
    const { notifications, click, values } = await setup();

    await click(ROW_ICONS, 2);
    await click(ROW_ICONS, -1);
    expect(notifications.deleteSummaryTemplate).not.toHaveBeenCalled();
    await click('.confirm__popup__actions button', 1);

    expect(notifications.deleteSummaryTemplate).toHaveBeenCalledExactlyOnceWith('t2');
    expect(values()).toEqual(['', '', '']);
    expect(notifications.summaryTemplates).toHaveBeenCalledTimes(2);
  });

  it('should ask before losing what was typed with the arrow and the X, then read the dropdown again', async () => {
    const { fixture, notifications, settle, click, type, values } = await setup();
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);

    await type('Codice');
    await click(CLOSE);
    expect(unsaved.asking()).toBe(true);
    unsaved.answer(false);
    await settle();
    expect(values()[0]).toBe('Codice');

    await click('.reservation__summary__templates__back button');
    unsaved.answer(true);
    await settle();
    expect(document.querySelector('.reservation__send__summary__popup')).not.toBeNull();
    expect(notifications.summaryTemplateCombobox).toHaveBeenCalledTimes(2);
    await click(CLOSE);
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('should show the templates without letting change them to who may not', async () => {
    const { all } = await setup({ isReadOnly: true });

    const controls = all<HTMLButtonElement | HTMLInputElement>(
      `${ROW_ICONS}, ${DEFAULTS}, ${FORM_BUTTONS}, .reservation__summary__templates__fields :is(input, textarea)`,
    );
    expect(controls).toHaveLength(11);
    expect(controls.every(({ disabled }) => disabled)).toBe(true);
  });
});
