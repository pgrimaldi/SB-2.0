export const DEFAULT_PAGE_SIZE = 10;

/** Ids of one delete or duplicate at most, as the backend (`BulkIdsRequest.MaxIds`). */
export const MAX_BULK_ITEMS = 300;

export type SortDirection = 'ascending' | 'descending';

export interface PageFilter {
  field: string;
  value: string[];
}

export interface PageRequest {
  page: number;
  pageSize: number;
  search: string;
  filters: PageFilter[];
  sortField: string;
  sortDirection: SortDirection;
}

export interface Page<T> {
  total: number;
  rows: T[];
}
