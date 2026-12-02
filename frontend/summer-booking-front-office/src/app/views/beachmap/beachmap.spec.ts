import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { MapDay } from '../../entities/beachmap/map-day';
import { MapOccupant } from '../../entities/beachmap/map-occupant';
import { MapOccupantKind } from '../../entities/enums/map-occupant-kind';
import { MapSpot } from '../../entities/configuration/map-spot';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { MapLayout } from '../../entities/settings/map-configuration/map-layout';
import { MapIcon } from '../../entities/settings/map-configuration/map-settings';
import { BookingMapService } from '../../services/api/booking/booking-map.service';
import { MapService } from '../../services/api/catalog/map.service';
import { Beachmap } from './beachmap';

const LAYOUT: MapLayout = {
  ...new MapLayout(),
  settings: { ...new MapLayout().settings, rows: 2, columns: 3 },
  spots: [{ ...new MapSpot(), id: 's1', row: 1, column: 2, spotType: 'umbrella', label: 'A1' }],
};
const DAY: MapDay = { ...new MapDay(), occupants: [{ ...new MapOccupant(), spotId: 's1' }] };

function setUp(layout: MapLayout, day: MapDay) {
  TestBed.configureTestingModule({
    providers: [
      provideTranslateService(),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: MapService, useValue: { layout: () => of(layout) } },
      { provide: BookingMapService, useValue: { day: () => of(day) } },
      { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
    ],
  });
  return TestBed.createComponent(Beachmap);
}

describe('Beachmap', () => {
  it('should show the map of Configurazione with the bookings of today, with the read error and Riprova when it cannot be read', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 18, 30));
    const status = 500;
    const answers = [
      throwError(
        () =>
          new HttpErrorResponse({ status, error: { status, code: ApiErrorCode.ServerUnexpected } }),
      ),
      of(LAYOUT),
    ];
    const layout = vi.fn(() => answers.shift()!);
    const day = vi.fn(() => of(DAY));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
        { provide: BookingMapService, useValue: { day } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    const fixture = TestBed.createComponent(Beachmap);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const page = fixture.componentInstance;

    expect(page['readError']()?.status).toBe(status);
    expect(element.querySelector('.configuration__grid__frame')).toBeNull();

    page['readAgain']();
    await fixture.whenStable();

    expect(layout).toHaveBeenCalledTimes(2);
    expect(day).toHaveBeenLastCalledWith('2027-07-15T00:00:00.000Z');
    expect(page['day']()).toEqual(DAY);
    expect(element.querySelectorAll('.configuration__grid__cell')).toHaveLength(6);
    expect(element.querySelector('.configuration__grid__spot__label')?.textContent).toBe('A1');
    expect(
      [...element.querySelectorAll('.configuration__grid__cell button')].every(
        (button) => (button as HTMLButtonElement).disabled,
      ),
    ).toBe(true);
  });

  it('should show the spots booked that day with their occupied icon, the umbrella one when they have none, and the free icon on the others', async () => {
    const spot = (id: string, column: number, spotType: string) => ({
      ...new MapSpot(),
      id,
      row: 1,
      column,
      spotType,
      label: id,
    });
    const settings = new MapLayout().settings;
    const layout: MapLayout = {
      ...new MapLayout(),
      settings: {
        ...settings,
        rows: 1,
        columns: 4,
        icons: {
          umbrella: {
            free: { ...new MapIcon(), name: 'Umbrella3' },
            occupied: { ...new MapIcon(), name: 'MixedSpot9' },
          },
          customArticles: [
            {
              variant: 1,
              icons: { free: new MapIcon(), occupied: { ...new MapIcon(), name: 'MixedSpot13' } },
            },
          ],
        },
      },
      spots: [
        spot('s1', 1, 'umbrella'),
        spot('s2', 2, 'sunbed'),
        spot('s3', 3, 'custom_article1'),
        spot('s4', 4, 'umbrella'),
      ],
    };
    const booked = (spotId: string, kind: MapOccupantKind) => ({
      ...new MapOccupant(),
      spotId,
      kind,
    });
    const fixture = setUp(layout, {
      ...new MapDay(),
      occupants: [
        booked('s1', MapOccupantKind.Reservation),
        booked('s2', MapOccupantKind.Reservation),
        booked('s3', MapOccupantKind.Reservation),
        booked('s4', MapOccupantKind.Hold),
      ],
    });
    await fixture.whenStable();
    const icons = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>(
        '.configuration__grid__spot__icon',
      ),
    ].map((icon) => icon.getAttribute('src'));

    expect(icons).toEqual([
      '/assets/images/MapConfiguration_MixedSpot9.svg',
      '/assets/images/MapConfiguration_MixedSpot9.svg',
      '/assets/images/MapConfiguration_MixedSpot13.svg',
      '/assets/images/MapConfiguration_Umbrella3.svg',
    ]);

    TestBed.resetTestingModule();
    const fixtureWithoutIcons = setUp(
      { ...layout, settings: { ...layout.settings, icons: new MapLayout().settings.icons } },
      { ...new MapDay(), occupants: [booked('s1', MapOccupantKind.Reservation)] },
    );
    await fixtureWithoutIcons.whenStable();

    expect(
      (fixtureWithoutIcons.nativeElement as HTMLElement)
        .querySelector('.configuration__grid__spot__icon')
        ?.getAttribute('src'),
    ).toBe('/assets/images/MapConfiguration_MixedSpot3.svg');
  });
});
