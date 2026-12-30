import { DOCUMENT } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { FileDownloadBehaviour } from '../../../../../behaviours/files/file-download.behaviour';
import { fileLinkOf } from '../../../../../behaviours/files/file-link';
import { isUploadable } from '../../../../../behaviours/files/uploadable-file';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { ReservationAttachment } from '../../../../../entities/bookings/reservation-attachment';
import {
  MAX_RESERVATION_ATTACHMENTS,
  MAX_RESERVATION_ATTACHMENT_MEGABYTES,
  RESERVATION_ATTACHMENT_TYPES,
} from '../../../../../entities/bookings/reservation-attachment-limits';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { AlertPopup } from '../../../../shared/ui/dialogs/alert-popup/alert-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FileUploadPopup } from '../../../../shared/ui/dialogs/file-upload-popup/file-upload-popup';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';

/**
 * "Gestisci allegati" and its popup: the files of the booking, read when it opens, to download or
 * delete, and a new one to upload. Each is saved at once: they are not part of what Salva sends.
 * The links of the backend last a few minutes, so a file is downloaded with one read at the click.
 */
@Component({
  selector: 'app-reservation-attachments',
  imports: [AlertPopup, Button, ConfirmPopup, FileUploadPopup, IconButton, Spinner, TranslatePipe],
  templateUrl: './reservation-attachments.html',
  styleUrl: './reservation-attachments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationAttachments implements UnsavedChanges, OnDestroy {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly fileDownload = inject(FileDownloadBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly injector = inject(Injector);
  private readonly origin = inject(DOCUMENT).location.origin;
  private readonly isWriteDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsWrite);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly attachIcon = ['/assets/images/UserManagement_ActionAttachment.svg'] as const;
  protected readonly downloadIcon = ['/assets/images/GeneralIcon_Download.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_CloseRed.svg'] as const;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly uploadIcons = [...this.closeIcon, ...this.attachIcon] as const;
  protected readonly acceptedTypes = RESERVATION_ATTACHMENT_TYPES.join();
  protected readonly limitArgs = { max: MAX_RESERVATION_ATTACHMENTS };

  protected readonly isOpen = signal(false);
  /** Null until they are read. */
  protected readonly attachments = signal<readonly ReservationAttachment[] | null>(null);
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly isReading = signal(false);
  private reading?: Subscription;
  private readonly readProblem = signal<ApiProblem | null>(null);
  protected readonly readErrorMessage = this.errorText.message(this.readProblem);

  protected readonly isActing = this.booking.isActing;
  protected readonly canManage = computed(
    () => this.booking.idReservation() !== null && !this.isActing() && !this.booking.isSaving(),
  );
  protected readonly isBusy = computed(() => this.isReading() || this.isActing());
  protected readonly canChange = computed(() => !this.isBusy() && !this.isWriteDenied());
  protected readonly isFull = computed(
    () => (this.attachments()?.length ?? 0) >= MAX_RESERVATION_ATTACHMENTS,
  );
  protected readonly canUpload = computed(
    () => this.canChange() && this.attachments() !== null && !this.isFull(),
  );

  protected readonly file = signal<File | null>(null);
  protected readonly isUploading = signal(false);
  private readonly uploadProblem = signal<ApiProblem | null>(null);
  protected readonly uploadErrorMessage = this.errorText.message(this.uploadProblem);

  protected readonly attachmentToDelete = signal<ReservationAttachment | null>(null);
  private readonly deleteProblem = signal<ApiProblem | null>(null);
  protected readonly deleteErrorMessage = this.errorText.message(this.deleteProblem);

  protected readonly idDownloading = signal<string | null>(null);
  private readonly downloadProblem = signal<ApiProblem | null>(null);
  protected readonly downloadErrorMessage = this.errorText.message(this.downloadProblem);
  protected readonly isDownloadErrorShown = signal(false);

  constructor() {
    this.unsaved.watch(this);
  }

  hasUnsavedChanges(): boolean {
    return this.isOpen() && this.file() !== null;
  }

  protected manage(): void {
    this.file.set(null);
    this.uploadProblem.set(null);
    this.isOpen.set(true);
    this.readFiles();
  }

  protected readFiles(): void {
    this.attachments.set(null);
    this.readProblem.set(null);
    this.idDownloading.set(null);
    this.read(
      () => undefined,
      (problem) => this.readProblem.set(problem),
    );
  }

  protected download({ id, fileName }: ReservationAttachment): void {
    this.idDownloading.set(id);
    this.read(
      (attachments) => {
        const attachment = attachments.find((other) => other.id === id);
        const url = fileLinkOf(attachment?.url ?? null, this.origin);
        if (url) {
          this.fileDownload.saveLink(url, fileName ?? '');
        } else {
          this.showDownloadError({
            status: HttpStatusCode.NotFound,
            code: ApiErrorCode.BookingAttachmentNotFound,
          });
        }
      },
      (problem) => this.showDownloadError(problem),
    );
  }

  protected chooseFile(file: File): void {
    const code = refusalOf(file);
    this.file.set(code ? null : file);
    this.uploadProblem.set(code && { status: HttpStatusCode.UnprocessableEntity, code });
  }

  protected upload(): void {
    const file = this.file();
    if (!file) {
      return;
    }
    this.uploadProblem.set(null);
    this.isUploading.set(true);
    this.booking.send(
      (idReservation) => this.reservations.uploadAttachment(idReservation, file),
      (attachment) => {
        this.isUploading.set(false);
        this.file.set(null);
        this.attachments.update((attachments) => [...(attachments ?? []), attachment]);
        this.showLast();
      },
      (problem) => {
        this.isUploading.set(false);
        this.uploadProblem.set(problem);
        this.readAfter(problem);
      },
      isBookingGone,
    );
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.isOpen.set(false);
    }
  }

  protected askDelete(attachment: ReservationAttachment): void {
    this.deleteProblem.set(null);
    this.attachmentToDelete.set(attachment);
  }

  protected delete(): void {
    const idAttachment = this.attachmentToDelete()?.id ?? null;
    if (idAttachment === null) {
      return;
    }
    this.deleteProblem.set(null);
    this.booking.send(
      (idReservation) => this.reservations.deleteAttachment(idReservation, idAttachment),
      () => {
        this.attachments.update(
          (attachments) => attachments?.filter(({ id }) => id !== idAttachment) ?? null,
        );
        this.attachmentToDelete.set(null);
      },
      (problem) => {
        this.deleteProblem.set(problem);
        this.readAfter(problem);
      },
      isBookingGone,
    );
  }

  private read(
    done: (attachments: readonly ReservationAttachment[]) => void,
    failed: (problem: ApiProblem) => void,
  ): void {
    const idReservation = this.booking.idReservation();
    if (idReservation === null) {
      return;
    }
    this.reading?.unsubscribe();
    this.isReading.set(true);
    this.reading = this.reservations.attachments(idReservation).subscribe({
      next: (attachments) => {
        this.endReading();
        this.attachments.set(attachments);
        done(attachments);
      },
      error: (error: unknown) => {
        this.endReading();
        failed(toApiProblem(error));
      },
    });
  }

  /** The file just uploaded, at the end of a list that may scroll. */
  private showLast(): void {
    afterNextRender(
      () => {
        const list = this.list()?.nativeElement;
        if (list) {
          list.scrollTop = list.scrollHeight;
        }
      },
      { injector: this.injector },
    );
  }

  private endReading(): void {
    this.isReading.set(false);
    this.idDownloading.set(null);
  }

  /** Someone else added or deleted files in the meantime. */
  private readAfter({ code }: ApiProblem): void {
    if (
      code === ApiErrorCode.BookingAttachmentLimit ||
      code === ApiErrorCode.BookingAttachmentNotFound
    ) {
      this.read(
        () => undefined,
        () => undefined,
      );
    }
  }

  private showDownloadError(problem: ApiProblem): void {
    this.downloadProblem.set(problem);
    this.isDownloadErrorShown.set(true);
    if (isBookingGone(problem)) {
      this.booking.reload();
    }
  }

  ngOnDestroy(): void {
    this.reading?.unsubscribe();
    this.unsaved.unwatch(this);
  }
}

/** Not on any 404: reading the booking again loses the changes not saved. */
function isBookingGone({ code }: ApiProblem): boolean {
  return code === ApiErrorCode.BookingReservationNotFound;
}

/** As the backend, so that a file it would refuse is not sent. */
function refusalOf(file: File): ApiErrorCode | null {
  if (!RESERVATION_ATTACHMENT_TYPES.includes(file.type)) {
    return ApiErrorCode.BookingAttachmentType;
  }
  return isUploadable(file, RESERVATION_ATTACHMENT_TYPES, MAX_RESERVATION_ATTACHMENT_MEGABYTES)
    ? null
    : ApiErrorCode.BookingAttachmentTooLarge;
}
