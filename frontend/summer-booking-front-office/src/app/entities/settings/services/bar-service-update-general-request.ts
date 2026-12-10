import { BarServiceCategory } from '../../enums/bar-service-category';
import { Language } from '../../shared/language';
import { ServiceTranslation } from './service-translation';

export class BarServiceUpdateGeneralRequest {
  idBarService: string | null = null;
  defaultLanguage: Language | null = null;
  translations: ServiceTranslation[] = [];
  category: BarServiceCategory | null = null;
  icon: string | null = null;
  isHighlighted = false;
}
