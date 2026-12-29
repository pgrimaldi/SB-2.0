import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { SpotAvailability } from '../../../entities/beachmap/spot-availability';
import { SpotStay } from '../../../entities/beachmap/spot-stay';
import { MapSpot } from '../../../entities/configuration/map-spot';
import { DayPart } from '../../../entities/enums/day-part';
import { SpotAvailabilityStatus } from '../../../entities/enums/spot-availability-status';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { MapLayout } from '../../../entities/settings/map-configuration/map-layout';
import { BookingMapService } from '../../../services/api/booking/booking-map.service';
import { MapService } from '../../../services/api/catalog/map.service';
import { ChosenMapSpot, MapSpotsPopup } from './map-spots-popup';

const LAYOUT: MapLayout = {
  ...new MapLayout(),
  settings: { ...new MapLayout().settings, rows: 2, columns: 3 },
  spots: [
    { ...new MapSpot(), id: 's1', row: 1, column: 2, spotType: 'umbrella', label: 'A1' },
    {
      ...new MapSpot(),
      id: 's2',
      row: 2,
      column: 1,
      spotType: 'sunbed',
      label: 'B1',
      sectorId: 'f1',
    },
    { ...new MapSpot(), id: 's3', row: 2, column: 2, spotType: 'umbrella', label: 'B2' },
    {
      ...new MapSpot(),
      id: 'e1',
      row: 2,
      column: 3,
      spotType: 'beach_element',
      beachElementId: 'b1',
    },
  ],
  sectors: [{ id: 'f1', name: 'Fila 1', sortOrder: 0 }],
};

@Component({
  imports: [MapSpotsPopup],
  template: `<app-map-spots-popup
    [spotIds]="spotIds"
    [isSingleChoice]="isSingleChoice()"
    [stay]="stay()"
    [(open)]="open"
    (chosen)="chosen.set($event)"
  />`,
})
class MapSpotsPopupHost {
  readonly open = signal(false);
  readonly spotIds = ['s1'];
  readonly isSingleChoice = signal(false);
  readonly stay = signal<SpotStay | null>(null);
  readonly chosen = signal<ChosenMapSpot[] | null>(null);
}

const cells = () => [...document.querySelectorAll<HTMLElement>('.configuration__grid__cell')];
const button = (cell: number) => cells()[cell].querySelector<HTMLButtonElement>('button')!;
const selected = () =>
  cells().flatMap((cell, index) =>
    cell.classList.contains('configuration__grid__cell__selected') ? [index] : [],
  );
const choose = () =>
  document.querySelector<HTMLButtonElement>('.map__spots__popup__buttons button')!;

describe('MapSpotsPopup', () => {
  const setup = async (
    answers: Observable<MapLayout>[],
    availabilities: Observable<SpotAvailability[]> = of([]),
  ) => {
    const layout = vi.fn(() => answers.shift()!);
    const availability = vi.fn(() => availabilities);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
        { provide: BookingMapService, useValue: { availability } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const fixture = TestBed.createComponent(MapSpotsPopupHost);
    await fixture.whenStable();
    const open = async (isOpen: boolean) => {
      fixture.componentInstance.open.set(isOpen);
      await fixture.whenStable();
    };
    const click = async (target: HTMLElement) => {
      target.click();
      await fixture.whenStable();
    };
    return { fixture, layout, availability, open, click };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should read the map at every opening, start from the chosen spots and give back the new choice', async () => {
    const { fixture, layout, availability, open, click } = await setup([of(LAYOUT), of(LAYOUT)]);

    await open(true);
    expect(selected()).toEqual([1]);
    expect([button(0), button(5)].map(({ disabled }) => disabled)).toEqual([true, true]);

    await click(button(3));
    await click(button(1));
    await click(choose());
    expect(fixture.componentInstance.chosen()).toEqual([
      { ...LAYOUT.spots[1], sectorName: 'Fila 1', seats: null },
    ]);
    expect(fixture.componentInstance.open()).toBe(false);

    await open(true);
    expect(layout).toHaveBeenCalledTimes(2);
    expect(availability).not.toHaveBeenCalled();
    await open(false);
  });

  it('should choose one spot alone among those free or held in the days asked, starting without one that is taken', async () => {
    const stay: SpotStay = {
      from: '2027-07-15T00:00:00.000Z',
      to: '2027-07-16T00:00:00.000Z',
      dayPart: DayPart.Morning,
    };
    const { fixture, availability, open, click } = await setup(
      [of(LAYOUT)],
      of([
        {
          spotId: 's1',
          status: SpotAvailabilityStatus.Occupied,
          busyDays: ['2027-07-15T00:00:00.000Z'],
        },
        { spotId: 's2', status: SpotAvailabilityStatus.Free, busyDays: [] },
        { spotId: 's3', status: SpotAvailabilityStatus.Held, busyDays: [] },
      ]),
    );
    fixture.componentInstance.isSingleChoice.set(true);
    fixture.componentInstance.stay.set(stay);

    await open(true);
    expect(availability).toHaveBeenCalledExactlyOnceWith(stay);
    expect(selected()).toEqual([]);
    expect([button(1), button(3), button(4)].map(({ disabled }) => disabled)).toEqual([
      true,
      false,
      false,
    ]);
    expect(choose().disabled).toBe(true);

    await click(button(3));
    await click(button(4));
    expect(selected()).toEqual([4]);
    await click(choose());
    expect(fixture.componentInstance.chosen()).toEqual([
      { ...LAYOUT.spots[2], sectorName: null, seats: null },
    ]);
  });

  it('should ask how many seats of an area to book, from 1 to those it has', async () => {
    const area = { ...LAYOUT.spots[1], isArea: true, areaSeatCount: 20 };
    const { fixture, open, click } = await setup(
      [of({ ...LAYOUT, spots: [LAYOUT.spots[2], area] })],
      of(
        ['s2', 's3'].map((spotId) => ({
          spotId,
          status: SpotAvailabilityStatus.Free,
          busyDays: [],
        })),
      ),
    );
    fixture.componentInstance.isSingleChoice.set(true);
    fixture.componentInstance.stay.set({
      from: '2027-07-15T00:00:00.000Z',
      to: '2027-07-16T00:00:00.000Z',
      dayPart: DayPart.FullDay,
    });
    const seats = () =>
      document.querySelector<HTMLInputElement>('.map__spots__popup__buttons input');
    await open(true);
    await click(button(4));
    expect(seats()).toBeNull();
    expect(choose().disabled).toBe(false);

    await click(button(3));
    expect(choose().disabled).toBe(true);
    for (const [value, isRefused] of [
      ['0', true],
      ['21', true],
      ['20', false],
    ] as const) {
      seats()!.value = value;
      seats()!.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(choose().disabled).toBe(isRefused);
    }
    await click(choose());
    expect(fixture.componentInstance.chosen()).toEqual([
      { ...area, sectorName: 'Fila 1', seats: 20 },
    ]);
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
      document.querySelector<HTMLButtonElement>('.map__spots__popup__error button');

    await open(true);
    expect(document.querySelector('.map__spots__popup__error__text')).not.toBeNull();
    retry()!.click();
    await fixture.whenStable();
    expect(layout).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll('.configuration__grid__cell')).toHaveLength(6);

    await open(false);
    await open(true);
    expect(document.querySelector('.map__spots__popup__error__text')).not.toBeNull();
    expect(retry()).toBeNull();
    await open(false);
  });
});
