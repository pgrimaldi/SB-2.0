import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ComboboxItem } from '../../../../entities/combobox/combobox-item';
import { WarehouseArticle } from '../../../../entities/warehouse/warehouse-article';
import { SectorService } from '../../../../services/api/catalog/sector.service';
import { WarehouseService } from '../../../../services/api/warehouse/warehouse.service';
import { ConfigurationPanel } from './configuration-panel';

const ARTICLES: WarehouseArticle[] = [
  { code: 'umbrella', mapPlaceable: true, isArea: false },
  { code: 'gazebo', mapPlaceable: false, isArea: false },
  { code: 'sunbed_area', mapPlaceable: true, isArea: true },
  { code: 'custom_article1', mapPlaceable: true, isArea: false },
];

const SECTORS: ComboboxItem[] = [
  { id: 'f1', value: 'Fila 1' },
  { id: 'f2', value: 'Altre file' },
];

const refusal = (status: number, code: string) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code } }));

describe('ConfigurationPanel', () => {
  const setup = async (
    answers: Observable<WarehouseArticle[]>[],
    sectorAnswers: Observable<ComboboxItem[]>[] = [of(SECTORS)],
    isWriteDenied = false,
  ) => {
    const inventoryArticles = vi.fn(() => answers.shift()!);
    const sectorCombobox = vi.fn(() => sectorAnswers.shift()!);
    // jsdom has no matchMedia.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: WarehouseService, useValue: { inventoryArticles } },
        { provide: SectorService, useValue: { sectorCombobox } },
        { provide: PermissionBehaviour, useValue: { isDenied: () => signal(isWriteDenied) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const fixture = TestBed.createComponent(ConfigurationPanel);
    const open = async (isOpen: boolean) => {
      fixture.componentRef.setInput('open', isOpen);
      await fixture.whenStable();
    };
    const articles = () =>
      [
        ...document.querySelectorAll(
          'app-configuration-article-tab .configuration__article__tab__articles app-checkbox',
        ),
      ].map((box) => box.textContent?.trim());
    const areas = () =>
      [
        ...document.querySelectorAll(
          'app-configuration-article-tab .configuration__article__tab__area app-checkbox',
        ),
      ].map((box) => box.textContent?.trim());
    const retry = () => [
      ...document.querySelectorAll<HTMLButtonElement>('.configuration__panel__error button'),
    ];
    const buttons = () => [
      ...document.querySelectorAll<HTMLButtonElement>('.side__panel__buttons app-button button'),
    ];
    const click = async (button: HTMLElement) => {
      button.click();
      await fixture.whenStable();
    };
    return {
      fixture,
      open,
      articles,
      areas,
      retry,
      buttons,
      click,
      inventoryArticles,
      sectorCombobox,
    };
  };

  it('should read the articles at the first opening and show only those that go on the map', async () => {
    const { open, articles, areas, inventoryArticles } = await setup([of(ARTICLES)]);

    await open(true);
    expect(articles()).toEqual(['Ombrellone', 'Articolo personalizzato 1']);
    expect(areas()).toEqual(['Area lettini']);

    await open(false);
    await open(true);
    expect(inventoryArticles).toHaveBeenCalledTimes(1);
    await open(false);
  });

  it('should show the error of the read with Riprova, which reads again', async () => {
    const { open, articles, retry, inventoryArticles } = await setup([
      refusal(500, ApiErrorCode.ServerUnexpected),
      of(ARTICLES),
    ]);

    await open(true);
    expect(articles()).toEqual([]);
    expect(retry()).toHaveLength(1);

    retry()[0].click();
    await open(true);
    expect(inventoryArticles).toHaveBeenCalledTimes(2);
    expect(articles()).toEqual(['Ombrellone', 'Articolo personalizzato 1']);
    await open(false);
  });

  it('should give no Riprova to who may not read the articles', async () => {
    const { open, retry } = await setup([refusal(403, ApiErrorCode.AuthForbidden)]);

    await open(true);
    expect(document.querySelector('.configuration__panel__error__text')).not.toBeNull();
    expect(retry()).toHaveLength(0);
    await open(false);
  });

  it('should read the rows and sectors at the first opening, and again on the field after an error', async () => {
    const { fixture, open, buttons, click, sectorCombobox } = await setup(
      [of(ARTICLES)],
      [refusal(500, ApiErrorCode.ServerUnexpected), of(SECTORS)],
    );
    const sectorField = () =>
      document.querySelector<HTMLElement>('app-configuration-article-tab app-filled-select')!;

    await open(true);
    expect(sectorCombobox).toHaveBeenCalledTimes(1);
    expect(sectorField().querySelector('.filled__select__error')).not.toBeNull();

    await click(buttons()[0]);
    sectorField().querySelector<HTMLElement>('mat-select')!.click();
    await fixture.whenStable();
    expect(sectorCombobox).toHaveBeenCalledTimes(2);
    expect(sectorField().querySelector('.filled__select__error')).toBeNull();

    await open(false);
    await open(true);
    expect(sectorCombobox).toHaveBeenCalledTimes(2);
    await open(false);
  });

  it('should open only to look at: Modifica lets the fields be changed, Annulla goes back', async () => {
    const { open, buttons, click } = await setup([of(ARTICLES)]);
    const boxes = () => [
      ...document.querySelectorAll<HTMLInputElement>(
        'app-configuration-article-tab input[type="checkbox"]',
      ),
    ];
    const label = () =>
      document.querySelector<HTMLInputElement>(
        'app-configuration-article-tab app-filled-text-field input',
      )!;

    await open(true);
    expect(boxes().every((box) => box.disabled)).toBe(true);
    expect(label().readOnly).toBe(true);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Modifica']);

    await click(buttons()[0]);
    expect(boxes().some((box) => box.disabled)).toBe(false);
    expect(label().readOnly).toBe(false);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Annulla', 'Salva']);

    await click(buttons()[0]);
    expect(boxes().every((box) => box.disabled)).toBe(true);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Modifica']);
    await open(false);
  });

  it('should keep Modifica off for who may not change the map', async () => {
    const { open, buttons } = await setup([of(ARTICLES)], [of(SECTORS)], true);

    await open(true);
    expect(buttons().map((button) => button.disabled)).toEqual([true]);
    await open(false);
  });

  it('should turn Salva on with an article, the number or name of the spot and its row, and the maximum of an area', async () => {
    const { fixture, open, buttons, click } = await setup([of(ARTICLES)]);
    const tab = () => document.querySelector<HTMLElement>('app-configuration-article-tab')!;
    const tick = (name: string) =>
      click(
        [...tab().querySelectorAll<HTMLElement>('app-checkbox')]
          .find((box) => box.textContent?.trim() === name)!
          .querySelector<HTMLInputElement>('input')!,
      );
    const type = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const isSaveOff = () => buttons()[1].disabled;

    await open(true);
    await click(buttons()[0]);
    expect(isSaveOff()).toBe(true);

    await tick('Ombrellone');
    await type(tab().querySelector<HTMLInputElement>('app-filled-text-field input')!, 'A1');
    expect(isSaveOff()).toBe(true);

    await click(tab().querySelector<HTMLElement>('app-filled-select mat-select')!);
    await click(document.querySelector<HTMLElement>('mat-option')!);
    expect(isSaveOff()).toBe(false);

    await tick('Area lettini');
    expect(isSaveOff()).toBe(true);

    const max = () =>
      tab().querySelector<HTMLInputElement>(
        '.configuration__article__tab__area app-filled-number-field input:not([disabled])',
      )!;
    await type(max(), '0');
    expect(tab().querySelector('.configuration__article__tab__error')?.textContent?.trim()).toBe(
      'Il valore del massimo deve essere superiore a 0',
    );
    expect(isSaveOff()).toBe(true);

    await type(
      tab().querySelector<HTMLInputElement>(
        '.configuration__article__tab__area app-filled-number-field input:not([disabled])',
      )!,
      '30',
    );
    expect(isSaveOff()).toBe(false);

    await type(tab().querySelector<HTMLInputElement>('app-filled-text-field input')!, '   ');
    expect(isSaveOff()).toBe(true);
    await open(false);
  });
});
