import { Language } from '../../shared/language';
import { ServiceTranslation } from './service-translation';

export class AutomaticPriceUpdateGeneralRequest {
  idAutomaticPrice: string | null = null;
  defaultLanguage: Language | null = null;
  translations: ServiceTranslation[] = [];
  /** Also the one read that is not one of `BarServiceIcon` and `StandardServiceIcon`. */
  icon: string | null = null;
}
