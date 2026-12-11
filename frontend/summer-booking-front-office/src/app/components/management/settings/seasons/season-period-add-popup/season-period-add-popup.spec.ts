import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { SeasonPeriodItem } from '../../../../../entities/settings/seasons/season-period-item';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { SeasonPeriodAddPopup } from './season-period-add-popup';

const period = (key: number, name: string): SeasonPeriodItem => ({
  ...new SeasonPeriodItem(),
  key,
  name,
});

@Component({
  imports: [SeasonPeriodAddPopup],
  template: `<app-season-period-add-popup
    [pathIcon]="['close.svg']"
    [isNextSeason]="true"
    [season]="season"
    [periods]="periods"
    [(open)]="open"
  />`,
})
class SeasonPeriodAddPopupHost {
  readonly open = signal(false);
  readonly season = { startsOn: '2027-05-01T00:00:00.000Z', endsOn: '2027-09-30T00:00:00.000Z' };
  readonly periods = [{ ...period(2, 'Alta stagione 2027'), continuesPeriodKey: 2 }];
}

describe('SeasonPeriodAddPopup', () => {
  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should continue a period of the current season not continued yet, and say under it when it is taken meanwhile', async () => {
    const periodList = vi.fn(() =>
      of([period(0, 'Bassa stagione'), period(1, 'Media stagione'), period(2, 'Alta stagione')]),
    );
    const addPeriod = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { status: 409, code: ApiErrorCode.PricingPeriodKeyTaken, args: { key: 1 } },
          }),
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: SeasonService, useValue: { periodList, addPeriod } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      error: { pricing: { period_key_taken: 'Già collegato' } },
      management: { settings: { seasons: { add_popup: { no_period: 'Nessuno' } } } },
    });
    translate.use('it');
    const fixture = TestBed.createComponent(SeasonPeriodAddPopupHost);
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const popup = document.querySelector<HTMLElement>('.season__period__add__popup')!;

    expect(periodList).toHaveBeenCalledWith(false);
    popup.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    await fixture.whenStable();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')];
    expect(options.map((option) => option.textContent?.trim())).toEqual([
      'Nessuno',
      'Bassa stagione',
      'Media stagione',
    ]);
    options[2].click();
    const name = popup.querySelector('input')!;
    name.value = 'Media stagione 2027';
    name.dispatchEvent(new Event('input'));
    const days = () =>
      popup.querySelectorAll<HTMLElement>(
        '.mat-calendar-body-cell:not(.mat-calendar-body-disabled)',
      );
    days()[0].click();
    await fixture.whenStable();
    days()[1].click();
    await fixture.whenStable();
    popup
      .querySelectorAll<HTMLButtonElement>('.season__period__add__popup__buttons button')[1]
      .click();
    await fixture.whenStable();

    expect(addPeriod).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ name: 'Media stagione 2027', continuesPeriodKey: 1 }),
    );
    expect(popup.querySelector('.filled__select__error')?.textContent?.trim()).toBe(
      'Già collegato',
    );
    expect(periodList).toHaveBeenCalledTimes(2);
  });
});
