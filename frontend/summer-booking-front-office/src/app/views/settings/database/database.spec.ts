import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { MAX_BOOKING_IDS } from '../../../entities/database/move-to-trash-request';
import { TrashOrigin } from '../../../entities/enums/trash-origin';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { BulkResult } from '../../../entities/shared/bulk-result';
import { DatabaseService } from '../../../services/api/database/database.service';
import { RESERVATIONS_URL } from '../../bookings/bookings-pages';
import { DATABASE_URL, TRASH_ORIGIN_STATE } from '../settings-pages';
import { Database } from './database';

describe('Database', () => {
  const setup = async (result: BulkResult, origin?: TrashOrigin) => {
    const trashItemList = vi.fn(() => of({ total: 1, rows: [] }));
    const restoreBookingItem = vi.fn(() => of(result));
    const deleteSelectedItem = vi.fn(() => of(result));
    const emptyTrash = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { isTrash: true } } } },
        {
          provide: DatabaseService,
          useValue: { trashItemList, restoreBookingItem, deleteSelectedItem, emptyTrash },
        },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    vi.spyOn(TestBed.inject(Location), 'getState').mockReturnValue(
      origin && { [TRASH_ORIGIN_STATE]: origin },
    );
    const translate = TestBed.inject(TranslateService);
    const options = { options: {} };
    translate.setTranslation('it', {
      management: {
        settings: {
          database: {
            filters: {
              booking_typology: options,
              agreement_booking: options,
              payment_status: options,
              chips: {},
            },
          },
        },
      },
    });
    translate.use('it');
    const fixture = TestBed.createComponent(Database);
    await fixture.whenStable();
    const select = async (ids: string[]) => {
      fixture.componentInstance['idSelectedBookings'].set(ids);
      await fixture.whenStable();
    };
    const button = (name: string) =>
      fixture.nativeElement.querySelector(`.database__${name} button`) as HTMLButtonElement;
    const confirm = async () => {
      [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
        .at(-1)!
        .click();
      await fixture.whenStable();
    };
    return {
      fixture,
      select,
      button,
      restore: () => button('restore'),
      confirm,
      trashItemList,
      restoreBookingItem,
      deleteSelectedItem,
      emptyTrash,
    };
  };

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should go back with its arrow to Prenotazioni when it opened the trash, to the Database page otherwise', async () => {
    const back = (element: HTMLElement) =>
      element.querySelector('.database__back')!.getAttribute('href');
    const { fixture } = await setup({ succeeded: [], failed: [] }, TrashOrigin.Reservations);
    expect(back(fixture.nativeElement)).toBe(RESERVATIONS_URL);

    TestBed.resetTestingModule();
    const other = await setup({ succeeded: [], failed: [] });
    expect(back(other.fixture.nativeElement)).toBe(DATABASE_URL);
  });

  it('should restore the chosen bookings and read the trash again', async () => {
    const { fixture, select, restore, trashItemList, restoreBookingItem } = await setup({
      succeeded: ['b1', 'b2'],
      failed: [],
    });
    await select(['b1', 'b2']);
    trashItemList.mockClear();

    restore().click();
    await fixture.whenStable();
    expect(restoreBookingItem).toHaveBeenCalledWith(['b1', 'b2']);
    expect(trashItemList).toHaveBeenCalledTimes(1);
    expect(restore().disabled).toBe(true); // nothing chosen any more
    expect(document.querySelector('.alert__popup')).toBeNull();
  });

  it('should say why some of the chosen bookings could not be restored', async () => {
    const { fixture, select, restore } = await setup({
      succeeded: ['b1'],
      failed: [{ id: 'b2', code: ApiErrorCode.BookingRestoreWindowExpired }],
    });
    await select(['b1', 'b2']);

    restore().click();
    await fixture.whenStable();
    expect(document.querySelector('.alert__popup')?.textContent).toContain('error.unknown');
    expect(restore().disabled).toBe(true);
  });

  it('should leave nothing chosen and read the trash again when an action fails half-way', async () => {
    const { fixture, select, restore, trashItemList, restoreBookingItem } = await setup({
      succeeded: [],
      failed: [],
    });
    restoreBookingItem.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { status: 409, code: ApiErrorCode.BookingVersionConflict },
          }),
      ),
    );
    await select(['b1', 'b2']);
    trashItemList.mockClear();

    restore().click();
    await fixture.whenStable();
    expect(trashItemList).toHaveBeenCalledTimes(1);
    expect(restore().disabled).toBe(true);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
  });

  it('should delete for good and empty the trash only once confirmed', async () => {
    const result = { succeeded: ['b1'], failed: [] };
    const { fixture, select, button, confirm, deleteSelectedItem, emptyTrash } =
      await setup(result);
    await select(['b1']);

    button('delete__forever').click();
    await fixture.whenStable();
    expect(deleteSelectedItem).not.toHaveBeenCalled();
    await confirm();
    expect(deleteSelectedItem).toHaveBeenCalledWith(['b1']);

    button('empty__trash').click();
    await fixture.whenStable();
    expect(emptyTrash).not.toHaveBeenCalled();
    await confirm();
    expect(emptyTrash).toHaveBeenCalledTimes(1);
  });

  it('should not act on more bookings than the backend takes at a time', async () => {
    const { select, restore } = await setup({ succeeded: [], failed: [] });
    await select(Array.from({ length: MAX_BOOKING_IDS + 1 }, (_, index) => `b${index}`));
    expect(restore().disabled).toBe(true);
    await select(['b1']);
    expect(restore().disabled).toBe(false);
  });
});
