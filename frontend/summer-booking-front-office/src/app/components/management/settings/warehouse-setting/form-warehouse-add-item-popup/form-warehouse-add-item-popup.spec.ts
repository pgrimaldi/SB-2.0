import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideTranslateService } from '@ngx-translate/core';
import { Subject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { WarehouseService } from '../../../../../services/api/warehouse/warehouse.service';
import { FormWarehouseAddItemPopup } from './form-warehouse-add-item-popup';

@Component({
  imports: [FormWarehouseAddItemPopup],
  template: `<app-form-warehouse-add-item-popup
    [pathIcon]="['close.svg']"
    [(open)]="open"
    (added)="added = added + 1"
  />`,
})
class FormWarehouseAddItemPopupHost {
  readonly open = signal(false);
  added = 0;
}

describe('FormWarehouseAddItemPopup', () => {
  const setup = async () => {
    const articleCombobox = vi.fn(() =>
      of([
        { id: 'a1', value: 'Lettino' },
        { id: 'a2', value: 'Ombrellone' },
      ]),
    );
    const addWarehouseItem = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: WarehouseService, useValue: { articleCombobox, addWarehouseItem } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    const fixture = TestBed.createComponent(FormWarehouseAddItemPopupHost);
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const popup = () => document.querySelector<HTMLElement>('.form__warehouse__add__item__popup');
    const trigger = () => popup()!.querySelector<HTMLElement>('.mat-mdc-select-trigger')!;
    const openSelect = async () => {
      trigger().click();
      await fixture.whenStable();
      return [...document.querySelectorAll<HTMLElement>('mat-option')];
    };
    return {
      fixture,
      host: fixture.componentInstance,
      popup,
      trigger,
      openSelect,
      articleCombobox,
      addWarehouseItem,
    };
  };

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should ask before the X or Annulla drops what is typed', async () => {
    const { fixture, host, popup } = await setup();
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);
    const closeX = () => document.querySelector<HTMLButtonElement>('.popup__frame__close')!;
    const cancel = () =>
      popup()!.querySelector<HTMLButtonElement>(
        '.form__warehouse__add__item__popup__buttons app-button button',
      )!;
    const typeQuantity = async () => {
      const quantity = popup()!.querySelectorAll('input')[0];
      quantity.value = '5';
      quantity.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };

    closeX().click(); // nothing typed
    await fixture.whenStable();
    expect(unsaved.asking()).toBe(false);
    expect(host.open()).toBe(false);

    host.open.set(true);
    await fixture.whenStable();
    await typeQuantity();
    closeX().click();
    await fixture.whenStable();
    expect(unsaved.asking()).toBe(true);
    unsaved.answer(false); // Resta
    await fixture.whenStable();
    expect(host.open()).toBe(true);

    cancel().click();
    await fixture.whenStable();
    expect(unsaved.asking()).toBe(true);
    unsaved.answer(true); // Esci senza salvare
    await fixture.whenStable();
    expect(host.open()).toBe(false);
  });

  it('should offer the articles of the property in the select', async () => {
    const { openSelect, articleCombobox } = await setup();

    expect(articleCombobox).toHaveBeenCalledWith();
    expect((await openSelect()).map((option) => option.textContent?.trim())).toEqual([
      'Lettino',
      'Ombrellone',
    ]);
  });

  it('should start from an empty form, with the articles loaded again, every time it opens', async () => {
    const { fixture, host, trigger, openSelect, articleCombobox } = await setup();

    (await openSelect())[1].click();
    await fixture.whenStable();
    expect(trigger().textContent?.trim()).toBe('Ombrellone');

    host.open.set(false);
    await fixture.whenStable();
    host.open.set(true);
    await fixture.whenStable();

    expect(trigger().textContent?.trim()).toBe('management.settings.warehouse.form.choose');
    expect(articleCombobox).toHaveBeenCalledTimes(2);
  });

  it('should keep the articles of the last opening when an earlier answer arrives late', async () => {
    const { fixture, host, openSelect, articleCombobox } = await setup();
    const late = new Subject<{ id: string; value: string }[]>();
    host.open.set(false);
    await fixture.whenStable();
    articleCombobox.mockReturnValueOnce(late);
    host.open.set(true);
    await fixture.whenStable();
    host.open.set(false);
    await fixture.whenStable();
    articleCombobox.mockReturnValueOnce(of([{ id: 'a3', value: 'Sdraio' }]));
    host.open.set(true);
    await fixture.whenStable();

    late.next([{ id: 'a1', value: 'Lettino' }]);
    await fixture.whenStable();
    expect((await openSelect()).map((option) => option.textContent?.trim())).toEqual(['Sdraio']);
  });

  it('should let the threshold alert be turned on only with a threshold above 0', async () => {
    const { fixture, popup } = await setup();
    const threshold = () =>
      popup()!.querySelectorAll('app-filled-number-field input')[1] as HTMLInputElement;
    const toggle = () => popup()!.querySelector('button[role="switch"]') as HTMLButtonElement;
    const type = async (text: string) => {
      threshold().value = text;
      threshold().dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };

    expect(toggle().disabled).toBe(true);
    await type('0');
    expect(toggle().disabled).toBe(true);

    await type('5');
    expect(toggle().disabled).toBe(false);
    toggle().click();
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-checked')).toBe('true');

    // Without a threshold above 0 the alert goes off and stays off.
    await type('');
    expect(toggle().disabled).toBe(true);
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    await type('3');
    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });

  /** Fills the whole form with the alert on; returns a getter of the Aggiungi button. */
  const fill = async ({ fixture, popup, openSelect }: Awaited<ReturnType<typeof setup>>) => {
    const add = () =>
      [...popup()!.querySelectorAll<HTMLButtonElement>('app-button button')].find((button) =>
        button.textContent?.includes('add'),
      )!;
    expect(add().disabled).toBe(true);
    (await openSelect())[1].click();
    await fixture.whenStable();
    const [quantity, threshold] = popup()!.querySelectorAll<HTMLInputElement>(
      'app-filled-number-field input',
    );
    for (const [input, text] of [
      [quantity, '7'],
      [threshold, '2'],
    ] as const) {
      input.value = text;
      input.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    popup()!.querySelector<HTMLButtonElement>('button[role="switch"]')!.click();
    await fixture.whenStable();
    expect(add().disabled).toBe(false);
    return add;
  };

  it('should add the article with a spinner, then close and tell the page', async () => {
    const context = await setup();
    const { fixture, host, popup, addWarehouseItem } = context;
    const answer = new Subject<void>();
    addWarehouseItem.mockReturnValue(answer);
    const add = await fill(context);

    add().click();
    await fixture.whenStable();
    expect(addWarehouseItem).toHaveBeenCalledWith({
      idArticle: 'a2',
      totalQuantity: 7,
      lowStockThreshold: 2,
      lowStockAlertEnabled: true,
    });
    expect(popup()!.querySelector('mat-progress-spinner')).not.toBeNull();
    expect(
      popup()!.querySelector('.form__warehouse__add__item__popup__fields')!.hasAttribute('inert'),
    ).toBe(true);
    add().click();
    expect(addWarehouseItem).toHaveBeenCalledTimes(1);

    answer.next();
    answer.complete();
    await fixture.whenStable();
    expect(host.open()).toBe(false);
    expect(host.added).toBe(1);
  });

  it('should leave threshold and alert as they are without a threshold, else send the alert shown', async () => {
    const { fixture, popup, openSelect, addWarehouseItem } = await setup();
    addWarehouseItem.mockReturnValue(of(undefined));
    const [quantity] = popup()!.querySelectorAll<HTMLInputElement>('app-filled-number-field input');
    const type = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const add = () =>
      [...popup()!.querySelectorAll<HTMLButtonElement>('app-button button')].find((button) =>
        button.textContent?.includes('add'),
      )!;
    (await openSelect())[0].click();
    await fixture.whenStable();
    await type(quantity, '4');

    add().click();
    await fixture.whenStable();
    expect(addWarehouseItem).toHaveBeenLastCalledWith({
      idArticle: 'a1',
      totalQuantity: 4,
      lowStockThreshold: null,
      lowStockAlertEnabled: null,
    });

    // A threshold of 0: the alert is off and goes off, never left on with no threshold.
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const [quantityAgain, thresholdAgain] = popup()!.querySelectorAll<HTMLInputElement>(
      'app-filled-number-field input',
    );
    (await openSelect())[0].click();
    await fixture.whenStable();
    await type(quantityAgain, '4');
    await type(thresholdAgain, '0');
    add().click();
    await fixture.whenStable();
    expect(addWarehouseItem).toHaveBeenLastCalledWith({
      idArticle: 'a1',
      totalQuantity: 4,
      lowStockThreshold: 0,
      lowStockAlertEnabled: false,
    });
  });

  it('should show the error of the API and keep the form when the article is not added', async () => {
    const context = await setup();
    const { fixture, host, popup, trigger, addWarehouseItem } = context;
    addWarehouseItem.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { status: 400, code: ApiErrorCode.ValidationFailed, title: 'Invalid request' },
          }),
      ),
    );
    const add = await fill(context);

    add().click();
    await fixture.whenStable();
    expect(host.open()).toBe(true);
    expect(host.added).toBe(0);
    // The message of the code (here the fallback key: the test has no translations).
    expect(
      popup()!.querySelector('.form__warehouse__add__item__popup__error')?.textContent?.trim(),
    ).toBe('error.unknown');
    expect(popup()!.querySelector('mat-progress-spinner')).toBeNull();
    expect(trigger().textContent?.trim()).toBe('Ombrellone');
  });

  it('should keep Aggiungi off with a quantity of 0 or over the backend limit, or a threshold over it', async () => {
    const context = await setup();
    const { fixture, popup } = context;
    const add = await fill(context);
    const [quantity, threshold] = popup()!.querySelectorAll<HTMLInputElement>(
      'app-filled-number-field input',
    );
    const type = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };

    await type(quantity, '0');
    expect(add().disabled).toBe(true);
    await type(quantity, '2147483648');
    expect(add().disabled).toBe(true);
    await type(quantity, '2147483647');
    expect(add().disabled).toBe(false);
    await type(threshold, '2147483648');
    expect(add().disabled).toBe(true);
  });

  it.each([
    [ApiErrorCode.InventoryQuantityOutOfRange, 0],
    [ApiErrorCode.InventoryThresholdAboveQuantity, 1],
  ])('should show %s of the new total under its field', async (code, index) => {
    const context = await setup();
    const { fixture, popup, addWarehouseItem } = context;
    addWarehouseItem.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { status: 422, code, args: { max: 9 } },
          }),
      ),
    );
    const add = await fill(context);

    add().click();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(
      popup()!
        .querySelectorAll('app-filled-number-field')
        [index].querySelector('.filled__number__field__error')
        ?.textContent?.trim(),
    ).toBe('error.unknown');
    expect(popup()!.querySelector('.form__warehouse__add__item__popup__error')).toBeNull();
  });

  it('should show an error of the API on a field under that field, not in the general message', async () => {
    const context = await setup();
    const { fixture, popup, addWarehouseItem } = context;
    addWarehouseItem.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              status: 400,
              code: ApiErrorCode.ValidationFailed,
              title: 'Invalid request',
              errors: [{ field: 'totalQuantity', code: ApiErrorCode.ValidationInvalid }],
            },
          }),
      ),
    );
    const add = await fill(context);

    add().click();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(
      popup()!
        .querySelectorAll('app-filled-number-field')[0]
        .querySelector('.filled__number__field__error')
        ?.textContent?.trim(),
    ).toBe('error.unknown');
    expect(popup()!.querySelector('.form__warehouse__add__item__popup__error')).toBeNull();
  });
});
