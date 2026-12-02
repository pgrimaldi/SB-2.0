import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { MapSpot } from '../../entities/configuration/map-spot';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { MapLayout } from '../../entities/settings/map-configuration/map-layout';
import { MapService } from '../../services/api/catalog/map.service';
import { Beachmap } from './beachmap';

const LAYOUT: MapLayout = {
  ...new MapLayout(),
  settings: { ...new MapLayout().settings, rows: 2, columns: 3 },
  spots: [{ ...new MapSpot(), id: 's1', row: 1, column: 2, spotType: 'umbrella', label: 'A1' }],
};

describe('Beachmap', () => {
  it('should show the map of Configurazione, with the read error and Riprova when it cannot be read', async () => {
    const status = 500;
    const answers = [
      throwError(
        () =>
          new HttpErrorResponse({ status, error: { status, code: ApiErrorCode.ServerUnexpected } }),
      ),
      of(LAYOUT),
    ];
    const layout = vi.fn(() => answers.shift()!);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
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
    expect(element.querySelectorAll('.configuration__grid__cell')).toHaveLength(6);
    expect(element.querySelector('.configuration__grid__spot__label')?.textContent).toBe('A1');
    expect(
      [...element.querySelectorAll('.configuration__grid__cell button')].every(
        (button) => (button as HTMLButtonElement).disabled,
      ),
    ).toBe(true);
  });
});
