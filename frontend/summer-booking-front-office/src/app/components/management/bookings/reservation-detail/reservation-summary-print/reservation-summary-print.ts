import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { FileDownloadBehaviour } from '../../../../../behaviours/files/file-download.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { AlertPopup } from '../../../../shared/ui/dialogs/alert-popup/alert-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';

/** The name of the PDF when the server gives none. */
const PDF_FALLBACK_NAME = 'prenotazione.pdf';

/** "Stampa": the PDF is of the booking as saved, so with changes not saved it asks first. */
@Component({
  selector: 'app-reservation-summary-print',
  imports: [AlertPopup, ConfirmPopup, TranslatePipe],
  templateUrl: './reservation-summary-print.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationSummaryPrint {
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly fileDownload = inject(FileDownloadBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  readonly isLoading = signal(false);
  protected readonly isAsked = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isErrorShown = signal(false);

  start(): void {
    if (this.booking.hasUnsavedChanges()) {
      this.isAsked.set(true);
    } else {
      this.print();
    }
  }

  /** The PDF in a new tab, as "Stampa" of the table of the bookings; saved when the tab is blocked. */
  protected print(): void {
    const idReservation = this.booking.idReservation();
    if (idReservation === null || this.isLoading()) {
      return;
    }
    const tab = this.fileDownload.openTab();
    this.isAsked.set(false);
    this.isLoading.set(true);
    this.reservations.reservationPdf(idReservation).subscribe({
      next: (file) => {
        this.isLoading.set(false);
        if (tab) {
          this.fileDownload.show(file, tab);
        } else {
          this.fileDownload.save(file, PDF_FALLBACK_NAME);
        }
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        this.isLoading.set(false);
        tab?.close();
        this.error.set(problem);
        this.isErrorShown.set(true);
        // Not on any 404: reading the booking again loses the changes not saved.
        if (problem.code === ApiErrorCode.BookingReservationNotFound) {
          this.booking.reload();
        }
      },
    });
  }
}
