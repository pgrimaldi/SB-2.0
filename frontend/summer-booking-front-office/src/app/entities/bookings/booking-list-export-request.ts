import { BookingListExportFormat } from '../enums/booking-list-export-format';
import { PageFilter, SortDirection } from '../pagination/page';

export interface BookingListExportRequest {
  search: string;
  filters: PageFilter[];
  sortField: string;
  sortDirection: SortDirection;
  format: BookingListExportFormat;
}
