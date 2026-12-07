import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { BookingBoxContent } from '../booking-box/booking-box';

/** What a booked spot shows with the bookings hidden: the content of its box, Sharing and the half day. */
export interface BookedSpotContent extends BookingBoxContent {
  /** The day shown is given up to Sharing and not resold yet: the spot looks free. */
  isShared: boolean;
  /** A half day in the afternoon: its letter at the bottom right, the morning's at the top left. */
  isAfternoon: boolean;
}

/**
 * A booked spot with the bookings hidden: its occupied icon with the signs of the booking and its
 * number; given up to Sharing, its free icon with the yellow dot.
 */
@Component({
  selector: 'app-booked-spot',
  templateUrl: './booked-spot.html',
  styleUrl: './booked-spot.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookedSpot {
  readonly booking = input.required<BookedSpotContent>();
  readonly icon = input.required<string>();
  readonly label = input.required<string | null>();
  protected readonly PaymentStatus = PaymentStatus;
}
