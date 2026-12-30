import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { FileDownloadBehaviour } from '../../../../../behaviours/files/file-download.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationAttachment } from '../../../../../entities/bookings/reservation-attachment';
import { MAX_RESERVATION_ATTACHMENTS } from '../../../../../entities/bookings/reservation-attachment-limits';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { MEGABYTE } from '../../../../../entities/shared/image-upload-types';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { ReservationAttachments } from './reservation-attachments';

const ID_RESERVATION = 'r1';
const FORM: ReservationAttachment = {
  id: 'a1',
  fileName: 'modulo.pdf',
  url: 'https://files.example.test/modulo.pdf?link=1',
};
/** Deleted by the backend at the end of its year. */
const OLD: ReservationAttachment = { id: 'a2', fileName: 'bonifico.pdf', url: null };
const PHOTO = new File(['photo'], 'documento.png', { type: 'image/png' });

const refusal = (status: number, code: ApiErrorCode) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code } }));

describe('ReservationAttachments', () => {
  const setup = async ({
    files = [FORM, OLD],
    id = ID_RESERVATION as string | null,
    denied = [] as Permission[],
  } = {}) => {
    const attachments = vi.fn((): Observable<ReservationAttachment[]> => of(files));
    const uploadAttachment = vi.fn((): Observable<ReservationAttachment> =>
      of({ id: 'a3', fileName: PHOTO.name, url: 'https://files.example.test/documento.png' }),
    );
    const deleteAttachment = vi.fn((): Observable<void> => of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        ReservationDetailBehaviour,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: AuthBehaviour, useValue: { user: signal(null) } },
        {
          provide: PermissionBehaviour,
          useValue: { isDenied: (permission: Permission) => signal(denied.includes(permission)) },
        },
        {
          provide: ReservationsService,
          useValue: { attachments, uploadAttachment, deleteAttachment },
        },
        { provide: CatalogService, useValue: {} },
        { provide: PriceListService, useValue: {} },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const booking = TestBed.inject(ReservationDetailBehaviour);
    booking.show({ ...new Reservation(), id });
    const fixture = TestBed.createComponent(ReservationAttachments);
    await fixture.whenStable();
    const click = (button: HTMLButtonElement | undefined) => {
      button!.click();
      return fixture.whenStable();
    };
    const buttonsOf = (selector: string) => [
      ...document.querySelectorAll<HTMLButtonElement>(selector),
    ];
    const manage = fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement;
    return {
      attachments,
      uploadAttachment,
      deleteAttachment,
      click,
      manage,
      open: () => click(manage),
      names: () =>
        [...document.querySelectorAll('.reservation__attachments__name bdi')].map(
          ({ textContent }) => textContent,
        ),
      downloadButtons: () => buttonsOf('.reservation__attachments__download button'),
      deleteButtons: () => buttonsOf('.reservation__attachments__delete button'),
      errors: () => document.querySelectorAll('.reservation__attachments__error').length,
      retry: () => buttonsOf('.reservation__attachments__retry button').at(0),
      confirmButtons: () => buttonsOf('.confirm__popup__actions button'),
      uploadPopup: () => document.querySelector('.file__upload__popup'),
      uploadButtons: () => buttonsOf('.file__upload__popup__actions button'),
      isBoxOff: () => document.querySelector('app-file-drop-zone input')!.matches(':disabled'),
      drop: async (file: File) => {
        const event = new Event('drop', { bubbles: true, cancelable: true });
        document
          .querySelector('app-file-drop-zone')!
          .dispatchEvent(Object.assign(event, { dataTransfer: { files: [file] } }));
        await fixture.whenStable();
      },
    };
  };

  const savedLinks = () =>
    vi.spyOn(FileDownloadBehaviour.prototype, 'saveLink').mockImplementation(() => undefined);

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should read the files of the booking when the popup opens and download one with a link read at the click, but not one deleted by the backend', async () => {
    const saveLink = savedLinks();
    const { attachments, open, names, downloadButtons, click } = await setup();
    expect(attachments).not.toHaveBeenCalled();

    await open();
    expect(attachments).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(names()).toEqual([FORM.fileName, OLD.fileName]);
    expect(downloadButtons()).toHaveLength(1);

    const url = 'https://files.example.test/modulo.pdf?link=2';
    attachments.mockReturnValue(of([{ ...FORM, url }]));
    await click(downloadButtons()[0]);
    expect(attachments).toHaveBeenCalledTimes(2);
    expect(saveLink).toHaveBeenCalledExactlyOnceWith(url, FORM.fileName);
  });

  it('should say that the file to download is no longer there, or why it cannot be read', async () => {
    const saveLink = savedLinks();
    const { attachments, open, names, downloadButtons, click } = await setup();
    await open();

    attachments.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await click(downloadButtons()[0]);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
    expect(names()).toHaveLength(2);
    await click(document.querySelector<HTMLButtonElement>('.alert__popup app-button button')!);

    attachments.mockReturnValueOnce(of([OLD]));
    await click(downloadButtons()[0]);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
    expect(names()).toEqual([OLD.fileName]);
    expect(saveLink).not.toHaveBeenCalled();
  });

  it('should offer to read again the files that could not be read, without uploading any until then', async () => {
    const { attachments, open, isBoxOff, errors, retry, names, click } = await setup();
    attachments.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await open();
    expect([errors(), isBoxOff()]).toEqual([1, true]);

    await click(retry());
    expect([errors(), isBoxOff()]).toEqual([0, false]);
    expect(names()).toHaveLength(2);
  });

  it('should upload one file the backend accepts and add it to the list, telling what is wrong with the others', async () => {
    const { open, uploadAttachment, uploadButtons, drop, names, click } = await setup();
    const error = () => document.querySelector('.file__upload__popup__error');
    await open();
    expect(uploadButtons()[1].disabled).toBe(true);

    for (const file of [
      new File(['text'], 'note.txt', { type: 'text/plain' }),
      new File([], 'vuoto.pdf', { type: 'application/pdf' }),
      new File([new Uint8Array(2 * MEGABYTE + 1)], 'grande.pdf', { type: 'application/pdf' }),
    ]) {
      await drop(file);
      expect([error() !== null, uploadButtons()[1].disabled]).toEqual([true, true]);
    }

    await drop(PHOTO);
    expect(error()).toBeNull();
    await click(uploadButtons()[1]);
    expect(uploadAttachment).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, PHOTO);
    expect(names()).toEqual([FORM.fileName, OLD.fileName, PHOTO.name]);
    expect(uploadButtons()[1].disabled).toBe(true);
  });

  it('should keep the popup open with the error of the backend, reading the files again when others were added meanwhile', async () => {
    const { open, attachments, uploadAttachment, uploadPopup, uploadButtons, drop, click } =
      await setup();
    uploadAttachment.mockReturnValueOnce(refusal(422, ApiErrorCode.BookingAttachmentLimit));
    await open();
    await drop(PHOTO);
    await click(uploadButtons()[1]);

    expect(uploadPopup()!.querySelector('.file__upload__popup__error')).not.toBeNull();
    expect(attachments).toHaveBeenCalledTimes(2);
  });

  it('should ask before losing the file chosen, and not without one', async () => {
    const { open, uploadPopup, uploadButtons, drop, click } = await setup();
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);
    await open();
    await click(uploadButtons()[0]);
    expect(uploadPopup()).toBeNull();

    await open();
    await drop(PHOTO);
    await click(uploadButtons()[0]);
    expect(unsaved.asking()).toBe(true);
    expect(uploadPopup()).not.toBeNull();
  });

  it('should not let the browser open a file dropped outside the box', async () => {
    const { open } = await setup();
    const isStopped = () =>
      !document.body.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }));

    expect(isStopped()).toBe(false);
    await open();
    expect(isStopped()).toBe(true);
  });

  it('should delete a file only once confirmed, reading the files again when it was already deleted', async () => {
    const { open, attachments, deleteAttachment, deleteButtons, confirmButtons, names, click } =
      await setup();
    await open();
    await click(deleteButtons()[0]);
    expect(deleteAttachment).not.toHaveBeenCalled();
    await click(confirmButtons()[1]);
    expect(deleteAttachment).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, FORM.id);
    expect(confirmButtons()).toHaveLength(0);
    expect(names()).toEqual([OLD.fileName]);

    deleteAttachment.mockReturnValueOnce(refusal(404, ApiErrorCode.BookingAttachmentNotFound));
    attachments.mockReturnValueOnce(of([]));
    await click(deleteButtons()[0]);
    await click(confirmButtons()[1]);
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();
    expect(names()).toEqual([]);
  });

  it.each([
    { booking: 'with room for more', options: {}, isManageOff: false, isBoxOff: false },
    {
      booking: 'with all the files it can have',
      options: {
        files: Array.from({ length: MAX_RESERVATION_ATTACHMENTS }, (_, index) => ({
          ...FORM,
          id: `a${index}`,
        })),
      },
      isManageOff: false,
      isBoxOff: true,
    },
    {
      booking: 'without the permission',
      options: { denied: [Permission.BookingsWrite] },
      isManageOff: false,
      isBoxOff: true,
    },
    { booking: 'not saved yet', options: { id: null }, isManageOff: true, isBoxOff: null },
  ])('should offer the upload only when the backend accepts it: $booking', async (example) => {
    const { manage, open, isBoxOff } = await setup(example.options);
    expect(manage.disabled).toBe(example.isManageOff);

    if (!example.isManageOff) {
      await open();
      expect(isBoxOff()).toBe(example.isBoxOff);
    }
  });
});
