import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { MapSpot } from '../../../../../entities/configuration/map-spot';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { MapLayout } from '../../../../../entities/settings/map-configuration/map-layout';
import { MapService } from '../../../../../services/api/catalog/map.service';
import { OnlineBookingSpotsPopup } from './online-booking-spots-popup';

const LAYOUT: MapLayout = {
  ...new MapLayout(),
  settings: { ...new MapLayout().settings, rows: 2, columns: 3 },
  spots: [
    { ...new MapSpot(), id: 's1', row: 1, column: 2, spotType: 'umbrella', label: 'A1' },
    { ...new MapSpot(), id: 's2', row: 2, column: 1, spotType: 'sunbed', label: 'B1' },
    {
      ...new MapSpot(),
      id: 'e1',
      row: 2,
      column: 3,
      spotType: 'beach_element',
      beachElementId: 'b1',
    },
  ],
};

@Component({
  imports: [OnlineBookingSpotsPopup],
  template: `<app-online-booking-spots-popup
    [spotIds]="spotIds"
    [(open)]="open"
    (chosen)="chosen.set($event)"
  />`,
})
class OnlineBookingSpotsPopupHost {
  readonly open = signal(false);
  readonly spotIds = ['s1'];
  readonly chosen = signal<string[] | null>(null);
}

describe('OnlineBookingSpotsPopup', () => {
  const setup = async (answers: Observable<MapLayout>[]) => {
    const layout = vi.fn(() => answers.shift()!);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const fixture = TestBed.createComponent(OnlineBookingSpotsPopupHost);
    await fixture.whenStable();
    const open = async (isOpen: boolean) => {
      fixture.componentInstance.open.set(isOpen);
      await fixture.whenStable();
    };
    return { fixture, layout, open };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should read the map at every opening, start from the chosen spots and give back the new choice', async () => {
    const { fixture, layout, open } = await setup([of(LAYOUT), of(LAYOUT)]);
    const cells = () => [...document.querySelectorAll<HTMLElement>('.configuration__grid__cell')];
    const button = (cell: number) => cells()[cell].querySelector<HTMLButtonElement>('button')!;
    const selected = () =>
      cells().flatMap((cell, index) =>
        cell.classList.contains('configuration__grid__cell__selected') ? [index] : [],
      );
    const click = async (target: HTMLElement) => {
      target.click();
      await fixture.whenStable();
    };

    await open(true);
    expect(selected()).toEqual([1]);
    expect([button(0), button(5)].map(({ disabled }) => disabled)).toEqual([true, true]);

    await click(button(3));
    await click(button(1));
    await click(
      document.querySelector<HTMLButtonElement>('.online__booking__spots__popup__buttons button')!,
    );
    expect(fixture.componentInstance.chosen()).toEqual(['s2']);
    expect(fixture.componentInstance.open()).toBe(false);

    await open(true);
    expect(layout).toHaveBeenCalledTimes(2);
    await open(false);
  });

  it('should show the read error with Riprova, which reads again, and no Riprova for 403', async () => {
    const refusal = (status: number, code: string) =>
      throwError(() => new HttpErrorResponse({ status, error: { status, code } }));
    const { fixture, layout, open } = await setup([
      refusal(500, ApiErrorCode.ServerUnexpected),
      of(LAYOUT),
      refusal(403, ApiErrorCode.AuthForbidden),
    ]);
    const retry = () =>
      document.querySelector<HTMLButtonElement>('.online__booking__spots__popup__error button');

    await open(true);
    expect(document.querySelector('.online__booking__spots__popup__error__text')).not.toBeNull();
    retry()!.click();
    await fixture.whenStable();
    expect(layout).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll('.configuration__grid__cell')).toHaveLength(6);

    await open(false);
    await open(true);
    expect(document.querySelector('.online__booking__spots__popup__error__text')).not.toBeNull();
    expect(retry()).toBeNull();
    await open(false);
  });
});
