import { UploadContentType } from '../enums/upload-content-type';

export const RESERVATION_ATTACHMENT_TYPES: readonly string[] = [
  UploadContentType.Pdf,
  UploadContentType.Jpeg,
  UploadContentType.Png,
];
export const MAX_RESERVATION_ATTACHMENT_MEGABYTES = 2;
export const MAX_RESERVATION_ATTACHMENTS = 10;
