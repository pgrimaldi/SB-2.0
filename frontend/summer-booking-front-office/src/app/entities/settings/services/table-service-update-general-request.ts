import { Language } from '../../shared/language';
import { ServiceTranslation } from './service-translation';

export class TableServiceUpdateGeneralRequest {
  idTableService: string | null = null;
  defaultLanguage: Language | null = null;
  translations: ServiceTranslation[] = [];
  isHighlighted = false;
}
