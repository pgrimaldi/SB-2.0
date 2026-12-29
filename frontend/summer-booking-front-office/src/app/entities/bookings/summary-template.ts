export const MAX_SUMMARY_TEMPLATE_TITLE_LENGTH = 160;
export const MAX_SUMMARY_TEMPLATE_SUBJECT_LENGTH = 255;
export const MAX_SUMMARY_TEMPLATE_BODY_LENGTH = 4000;

/** The backend puts the data of the booking in their place: in English, the same in every language. */
export const SUMMARY_TEMPLATE_PLACEHOLDERS = {
  customer: '@fullname',
  spots: '@location',
  dates: '@date',
  package: '@package',
  additional_items: '@additionalitems',
  bar_services: '@barservices',
  services: '@additionalservices',
  hourly_services: '@hourlyservices',
  total: '@total',
  final_balance: '@finalbalance',
  deposit: '@deposit',
  payments: '@payments',
  balance_due: '@remainstobepaid',
  property_phone: '@phonenumber',
} as const;

export class SummaryTemplate {
  idTemplate: string | null = null;
  title: string | null = null;
  subject: string | null = null;
  body: string | null = null;
  isDefault = false;
  version: string | null = null;
}
