import { Language } from '../../shared/language';
import { ServiceTranslation } from './service-translation';

export class TableServiceSelectedGeneralInfo {
  idTableService: string | null = null;
  defaultLanguage: Language | null = null;
  translations: ServiceTranslation[] = [];
  isHighlighted: boolean | null = null;
  version: string | null = null;
}
