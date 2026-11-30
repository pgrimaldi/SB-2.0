import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideTranslateService } from '@ngx-translate/core';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { ReadErrorPopup } from './read-error-popup';

@Component({
  imports: [ReadErrorPopup],
  template: `<app-read-error-popup [(problem)]="problem" />`,
})
class ReadErrorPopupHost {
  readonly problem = signal<ApiProblem | null>(null);
}

describe('ReadErrorPopup', () => {
  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should offer Riprova only when reading again can help: not for a 404 nor for a 403', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    const fixture = TestBed.createComponent(ReadErrorPopupHost);
    const buttonsFor = async (problem: ApiProblem) => {
      fixture.componentInstance.problem.set(problem);
      await fixture.whenStable();
      const count = document.querySelectorAll('.table__error__popup__actions button').length;
      fixture.componentInstance.problem.set(null);
      await fixture.whenStable();
      return count;
    };

    expect(await buttonsFor({ status: 500, code: ApiErrorCode.ServerUnexpected })).toBe(2);
    expect(await buttonsFor({ status: 404, code: ApiErrorCode.ResourceNotFound })).toBe(1);
    expect(await buttonsFor({ status: 403, code: ApiErrorCode.AuthForbidden })).toBe(1);
  });
});
