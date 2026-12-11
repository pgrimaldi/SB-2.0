import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { MAX_BULK_ITEMS } from '../../../entities/pagination/page';
import { DeleteItemsPopup } from './delete-items-popup';

@Component({
  imports: [DeleteItemsPopup],
  template: `<app-delete-items-popup
    [idItems]="idItems()"
    [itemName]="itemName()"
    translationKey="management.settings.warehouse.delete"
    [action]="action"
    [forceCode]="forceCode()"
    [(open)]="open"
    (deleted)="deleted = $event"
    (failed)="failed = $event"
  />`,
})
class DeleteItemsPopupHost {
  readonly idItems = signal<readonly string[]>(['a1']);
  readonly itemName = signal<string | null>('Lettino');
  readonly open = signal(false);
  readonly forceCode = signal<string | null>(null);
  action: (idItems: string[], force: boolean) => Observable<void> = vi.fn();
  deleted: readonly string[] = [];
  failed: ApiProblem | null = null;
}

describe('DeleteItemsPopup', () => {
  const setup = async (prepare?: (host: DeleteItemsPopupHost) => void) => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    const fixture = TestBed.createComponent(DeleteItemsPopupHost);
    prepare?.(fixture.componentInstance);
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const dialog = () => document.querySelector<HTMLElement>('mat-dialog-container');
    const confirm = async () => {
      dialog()!.querySelectorAll<HTMLButtonElement>('app-button button')[1].click();
      await fixture.whenStable();
    };
    return { fixture, host: fixture.componentInstance, confirm };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should close at once, wait with the page spinner, then tell the page which ones', async () => {
    const answer = new Subject<void>();
    const action = vi.fn(() => answer.asObservable());
    const { fixture, host, confirm } = await setup((page) => {
      page.idItems.set(['a1', 'a2']);
      page.action = action;
    });

    await confirm();
    expect(action).toHaveBeenCalledWith(['a1', 'a2'], false);
    expect(host.open()).toBe(false);
    expect(document.querySelector('.page__spinner')).not.toBeNull();

    answer.next();
    answer.complete();
    await fixture.whenStable();
    expect(document.querySelector('.page__spinner')).toBeNull();
    expect(host.deleted).toEqual(['a1', 'a2']);
  });

  it('should show the error in a popup and give it to the page when nothing is deleted', async () => {
    const { host, confirm } = await setup((page) => {
      page.action = () =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { status: 400, code: ApiErrorCode.ValidationFailed, title: 'Invalid request' },
            }),
        );
    });

    await confirm();
    expect(host.open()).toBe(false);
    expect(host.deleted).toEqual([]);
    expect(host.failed?.code).toBe(ApiErrorCode.ValidationFailed);
    expect(document.querySelector('.page__spinner')).toBeNull();
    // The message of the code (here the fallback key: the test has no translations).
    expect(document.querySelector('.alert__popup__text')?.textContent?.trim()).toBe(
      'error.unknown',
    );
  });

  it('should ask again on the error the page may override, then repeat the call with force', async () => {
    const action = vi.fn((_idItems: string[], force: boolean) =>
      force
        ? of(undefined)
        : throwError(
            () =>
              new HttpErrorResponse({
                status: 409,
                error: {
                  status: 409,
                  code: ApiErrorCode.InventoryItemBooked,
                  args: { articleName: 'Lettino', bookings: 2, committed: 3 },
                },
              }),
          ),
    );
    const { host, confirm } = await setup((page) => {
      page.forceCode.set(ApiErrorCode.InventoryItemBooked);
      page.action = action;
    });

    await confirm();
    expect(host.failed).toBeNull();
    expect(document.querySelector('.alert__popup__text')).toBeNull();
    expect(document.querySelector('.confirm__popup__text')?.textContent?.trim()).toBe(
      'management.settings.warehouse.delete.forced.one',
    );

    await confirm();
    expect(action).toHaveBeenLastCalledWith(['a1'], true);
    expect(host.deleted).toEqual(['a1']);
  });

  it('should not ask for more items than the backend takes in one call', async () => {
    await setup((page) => {
      page.itemName.set(null);
      page.idItems.set(Array.from({ length: MAX_BULK_ITEMS + 1 }, (_, index) => `a${index}`));
    });

    expect(document.querySelectorAll('app-button button')).toHaveLength(1);
    expect(document.querySelector('.alert__popup__text')?.textContent?.trim()).toBe(
      'invalidate.max_items',
    );
  });

  it('should show the error of the field when the backend gives one', async () => {
    const { confirm } = await setup((page) => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('it', {
        error: { validation: { max_items: 'Al massimo {{max}} elementi alla volta.' } },
      });
      translate.use('it');
      page.action = () =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: {
                status: 400,
                code: ApiErrorCode.ValidationFailed,
                errors: [
                  { field: 'ids', code: ApiErrorCode.ValidationMaxItems, args: { max: 300 } },
                ],
              },
            }),
        );
    });

    await confirm();
    expect(document.querySelector('.alert__popup__text')?.textContent?.trim()).toBe(
      'Al massimo 300 elementi alla volta.',
    );
  });
});
