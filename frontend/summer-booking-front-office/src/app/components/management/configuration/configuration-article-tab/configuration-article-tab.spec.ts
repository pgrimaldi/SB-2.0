import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import { WarehouseArticle } from '../../../../entities/warehouse/warehouse-article';
import { ConfigurationArticleTab } from './configuration-article-tab';

const article = (code: string, flags: Partial<WarehouseArticle> = {}): WarehouseArticle => ({
  code,
  mapPlaceable: true,
  isArea: false,
  ...flags,
});

describe('ConfigurationArticleTab', () => {
  const setup = async (articles: WarehouseArticle[]) => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const draft = signal(new FillMapCellsRequest());
    const draftForm = TestBed.runInInjectionContext(() => form(draft));
    const fixture = TestBed.createComponent(ConfigurationArticleTab);
    fixture.componentRef.setInput('form', draftForm);
    fixture.componentRef.setInput('articles', articles);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    return { fixture, element, draft };
  };

  it('should show the articles it gets, by name, and keep one chosen at a time', async () => {
    const { fixture, element, draft } = await setup(
      ['umbrella', 'sunbed_xl', 'cabin', 'parking', 'custom_article2', 'brand_new'].map((code) =>
        article(code),
      ),
    );
    const boxes = () => [
      ...element.querySelectorAll<HTMLInputElement>(
        '.configuration__article__tab__articles input[type="checkbox"]',
      ),
    ];
    const ticked = () => boxes().map((box) => box.checked);
    const click = async (index: number) => {
      boxes()[index].click();
      await fixture.whenStable();
    };

    expect(
      [...element.querySelectorAll('.configuration__article__tab__articles app-checkbox')].map(
        (box) => box.textContent?.trim(),
      ),
    ).toEqual([
      'Ombrellone',
      'Lettino XL',
      'Cabina',
      'Parcheggio',
      'Articolo personalizzato 2',
      'brand_new',
    ]);

    await click(1);
    expect(draft().spotType).toBe('sunbed_xl');

    await click(4);
    expect(draft().spotType).toBe('custom_article2');
    expect(ticked()).toEqual([false, false, false, false, true, false]);

    await click(4);
    expect(draft().spotType).toBeNull();
    expect(ticked().some((isTicked) => isTicked)).toBe(false);

    // Two clicks before the page is drawn again: only the last article stays ticked.
    boxes()[2].click();
    boxes()[3].click();
    await fixture.whenStable();
    expect(draft().spotType).toBe('parking');
    expect(ticked()).toEqual([false, false, false, true, false, false]);
  });

  it('should put the areas (isArea) in a block of their own, the maximum only for the chosen one', async () => {
    const { fixture, element, draft } = await setup([
      article('sunbed'),
      article('gazebo', { mapPlaceable: false }),
      article('ticket', { isArea: true }),
      article('sunbed_area', { isArea: true }),
      article('cabin_area', { isArea: true }),
    ]);
    const areas = () => [
      ...element.querySelectorAll<HTMLElement>('.configuration__article__tab__area'),
    ];
    const maxima = () =>
      areas().map((area) => area.querySelector<HTMLInputElement>('app-filled-number-field input')!);

    expect(
      [...element.querySelectorAll('.configuration__article__tab__articles app-checkbox')].map(
        (box) => box.textContent?.trim(),
      ),
    ).toEqual(['Lettino']);
    expect(areas().map((area) => area.querySelector('app-checkbox')?.textContent?.trim())).toEqual([
      'Ticket',
      'Area lettini',
      'Area cabine',
    ]);
    expect(maxima().map((max) => max.disabled)).toEqual([true, true, true]);

    areas()[2].querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    await fixture.whenStable();
    expect(maxima().map((max) => max.disabled)).toEqual([true, true, false]);

    maxima()[2].value = '40';
    maxima()[2].dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(draft().spotType).toBe('cabin_area');
    expect(draft().areaSeatCount).toBe(40);

    areas()[0].querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    await fixture.whenStable();
    expect(draft().spotType).toBe('ticket');
    expect(draft().areaSeatCount).toBeNull();
    expect(maxima().map((max) => max.value)).toEqual(['', '', '']);
  });
});
