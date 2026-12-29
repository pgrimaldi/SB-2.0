import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { minutesOf, timeAfter } from '../../../behaviours/dates/times';
import { isUploadable } from '../../../behaviours/files/uploadable-file';
import {
  isEmailAddress,
  isWebAddress,
  withWebScheme,
} from '../../../components/shared/forms/validators';
import { ReservationBarServiceItem } from '../../../entities/bookings/reservation-bar-service-item';
import { ReservationHourlyServiceItem } from '../../../entities/bookings/reservation-hourly-service-item';
import { ReservationHourlyTimeSlot } from '../../../entities/bookings/reservation-hourly-time-slot';
import { ReservationStandardServiceItem } from '../../../entities/bookings/reservation-standard-service-item';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { BarServiceCategory } from '../../../entities/enums/bar-service-category';
import { BarServiceIcon } from '../../../entities/enums/bar-service-icon';
import { StandardServiceIcon } from '../../../entities/enums/standard-service-icon';
import { TableServiceAvailabilityMode } from '../../../entities/enums/table-service-availability-mode';
import { TableServiceBookingPayment } from '../../../entities/enums/table-service-booking-payment';
import { TableServiceDepositMode } from '../../../entities/enums/table-service-deposit-mode';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import {
  BathhouseGeneralInformation,
  MAX_BATHHOUSE_PHONE_LENGTH,
  MAX_BATHHOUSE_POSTAL_CODE_LENGTH,
  MAX_BATHHOUSE_TEXT_LENGTH,
} from '../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { BathhouseDocument } from '../../../entities/enums/bathhouse-document';
import { BathhouseServiceGroup } from '../../../entities/enums/bathhouse-service-group';
import { PetPolicy } from '../../../entities/enums/pet-policy';
import { ReservationServiceKind } from '../../../entities/enums/reservation-service-kind';
import {
  BathhouseMedia,
  MAX_BATHHOUSE_PDF_MEGABYTES,
  MAX_BATHHOUSE_PHOTO_QUANTITY,
  MAX_VIRTUAL_TOUR_URL_LENGTH,
} from '../../../entities/settings/bathhouse-configuration/bathhouse-media';
import { BathhouseMediaRequest } from '../../../entities/settings/bathhouse-configuration/bathhouse-media-request';
import { BathhouseSelectedMedia } from '../../../entities/settings/bathhouse-configuration/bathhouse-selected-media';
import { BathhouseSelectedServices } from '../../../entities/settings/bathhouse-configuration/bathhouse-selected-services';
import { PropertyInfoDocument } from '../../../entities/settings/bathhouse-configuration/property-info-document';
import { PropertyInfoMedia } from '../../../entities/settings/bathhouse-configuration/property-info-media';
import { BathhouseServiceItem } from '../../../entities/settings/bathhouse-configuration/bathhouse-service-item';
import { AutomaticPriceAddItemRequest } from '../../../entities/settings/services/automatic-price-add-item-request';
import { AutomaticPriceItem } from '../../../entities/settings/services/automatic-price-item';
import { AutomaticPriceSelectedGeneralInfo } from '../../../entities/settings/services/automatic-price-selected-general-info';
import { AutomaticPriceSelectedPricesValidity } from '../../../entities/settings/services/automatic-price-selected-prices-validity';
import { AutomaticPriceServices } from '../../../entities/settings/services/automatic-price-services';
import { BarServiceAddItemRequest } from '../../../entities/settings/services/bar-service-add-item-request';
import { BarServiceItem } from '../../../entities/settings/services/bar-service-item';
import { BarServiceSelectedBookingOptions } from '../../../entities/settings/services/bar-service-selected-booking-options';
import { BarServiceSelectedGeneralInfo } from '../../../entities/settings/services/bar-service-selected-general-info';
import { BarServiceSelectedPrices } from '../../../entities/settings/services/bar-service-selected-prices';
import { ServiceTimeSlot } from '../../../entities/enums/service-time-slot';
import { HourlyServiceAddItemRequest } from '../../../entities/settings/services/hourly-service-add-item-request';
import { HourlyServiceBookingOption } from '../../../entities/settings/services/hourly-service-booking-option';
import { HourlyServiceItem } from '../../../entities/settings/services/hourly-service-item';
import { HourlyServiceSelectedBookingOptions } from '../../../entities/settings/services/hourly-service-selected-booking-options';
import { HourlyServiceSelectedGeneralInfo } from '../../../entities/settings/services/hourly-service-selected-general-info';
import { HourlyServiceSelectedPrices } from '../../../entities/settings/services/hourly-service-selected-prices';
import {
  MAX_CUSTOM_TIME_SLOT_MINUTES,
  ServiceAvailabilityOption,
} from '../../../entities/settings/services/service-availability-option';
import {
  MAX_SERVICE_BOOKING_QUANTITY,
  ServiceBookingOption,
} from '../../../entities/settings/services/service-booking-option';
import { ServicePeriodAvailability } from '../../../entities/settings/services/service-period-availability';
import { ServicePeriodPrice } from '../../../entities/settings/services/service-period-price';
import { MAX_SERVICE_PRICE } from '../../../entities/settings/services/service-price';
import { ServiceTranslation } from '../../../entities/settings/services/service-translation';
import { ServiceVariant } from '../../../entities/settings/services/service-variant';
import { StandardServiceAddItemRequest } from '../../../entities/settings/services/standard-service-add-item-request';
import { StandardServiceItem } from '../../../entities/settings/services/standard-service-item';
import { StandardServiceSelectedBookingOptions } from '../../../entities/settings/services/standard-service-selected-booking-options';
import { StandardServiceSelectedGeneralInfo } from '../../../entities/settings/services/standard-service-selected-general-info';
import { StandardServiceSelectedPrices } from '../../../entities/settings/services/standard-service-selected-prices';
import { TableServiceAddItemRequest } from '../../../entities/settings/services/table-service-add-item-request';
import { TableServiceAvailabilityDay } from '../../../entities/settings/services/table-service-availability-day';
import { TableServiceItem } from '../../../entities/settings/services/table-service-item';
import { TableServiceSelectedAvailabilityBookings } from '../../../entities/settings/services/table-service-selected-availability-bookings';
import { TableServiceSelectedGeneralInfo } from '../../../entities/settings/services/table-service-selected-general-info';
import {
  MAX_SEAT_PER_TABLE_QUANTITY,
  MAX_TABLE_QUANTITY,
  MAX_TOTAL_SEAT_QUANTITY,
} from '../../../entities/settings/services/table-service-table-group';
import { MAX_EMAIL_LENGTH } from '../../../entities/shared/email-address';
import {
  IMAGE_UPLOAD_TYPES,
  MAX_IMAGE_UPLOAD_MEGABYTES,
  MEGABYTE,
} from '../../../entities/shared/image-upload-types';
import { DAYS_OF_WEEK } from '../../../entities/shared/days-of-week';
import { Language } from '../../../entities/shared/language';
import { Country } from '../../../entities/shared/country';
import { onlyFieldsOf } from '../../api/only-fields-of';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { PDF_UPLOAD_TYPES } from '../../../entities/shared/pdf-upload-types';
import {
  MockFieldError,
  notFoundWithoutBody,
  problem,
  resourceNotFound,
} from '../errors/problem.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { VatOptions } from '../../../entities/shared/vat-options';
import { DELETED_SECTOR } from './sectors-data.mock';
import {
  bookingOptionErrors,
  iconErrors,
  isNotLater,
  isPeriodOfSeason,
  isSectorOfProperty,
  missingPeriod,
  missingSector,
  sectorErrors,
  translationErrors,
  VAT_RATES,
  vatRateNotAllowed,
} from './service-checks.mock';
import {
  MockCopyError,
  ServiceTable,
  deleteServicesAnswer,
  duplicateServicesAnswer,
  languageOf,
  nameToSave,
  naturalOrder,
  serviceListAnswer,
  shownName,
} from './service-tables.mock';
import { savedWithVersion, versionConflict, versionOf } from '../versions/versions.mock';

/** ISO 3166-1 alpha-2 codes, in the order of `catalog.countries.sort_order`. */
const COUNTRY_CODES = ['IT', 'FR', 'DE', 'CN'] as const;
const COUNTRY_CODE_LENGTH = 2;
/** As `PUT /property-info/amenities`. */
const MAX_SAVED_SERVICE_QUANTITY = 200;
/** The backend's limit of Descrizione and Regolamento, counted on their HTML. */
const MAX_BACKEND_RICH_TEXT_LENGTH = 20_000;
/** `SavePropertyInfoRequestValidator.CancellationWindows`. */
const NOTICE_HOURS: readonly number[] = [3, 12, 24, 48, 72, 168];

/**
 * `GET /api/catalog/lookups/countries`: the active countries, `code` = ISO code and `name` in the language
 * of `Accept-Language` (the backend has a translation per country and language), in the order of
 * `sort_order`. Open also without an access token, as in the backend.
 */
export const lookupCountriesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  const names = new Intl.DisplayNames([request.headers.get('Accept-Language') ?? 'it'], {
    type: 'region',
  });
  const countries: Country[] = COUNTRY_CODES.map((code) => ({
    code,
    name: names.of(code) ?? code,
  }));
  return of(new HttpResponse({ status: 200, url: request.url, body: countries })).pipe(delay(150));
};

/**
 * `GET /api/catalog/lookups/vat-options`: the VAT of the country of the property, the rate proposed
 * first (Italy: 22) and the exempt natures, `n4` the default one. 401 without a valid access token.
 */
export const vatOptionsMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const options: VatOptions = {
    countryCode: 'IT',
    rates: [...VAT_RATES],
    exemptNatures: ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'],
    defaultExemptNature: 'n4',
  };
  return of(new HttpResponse({ status: 200, url: request.url, body: options })).pipe(delay(150));
};

const SERVICE_LANGUAGES = ['it', 'en', 'fr', 'es', 'de', 'zh', 'ar'] as const;

/**
 * The services of the catalogue as the backend has them (`catalog.service_amenities`, in its order):
 * id, category, icon and the name in it, en, fr, es, de, zh, ar.
 */
const SERVICES: readonly {
  idService: number;
  categoryCode: BathhouseServiceGroup;
  icon: string;
  names: readonly [string, string, string, string, string, string, string];
}[] = [
  {
    idService: 14,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'AccessibleForward',
    names: [
      'Accesso disabili',
      'Disabled access',
      'Accès handicapés',
      'Acceso para discapacitados',
      'Barrierefreier Zugang',
      '无障碍通道',
      'مدخل لذوي الإعاقة',
    ],
  },
  {
    idService: 1,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Accessible',
    names: [
      'Doccia per disabili',
      'Accessible shower',
      'Douche accessible',
      'Ducha adaptada',
      'Behindertengerechte Dusche',
      '无障碍淋浴',
      'دش لذوي الإعاقة',
    ],
  },
  {
    idService: 31,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Shower',
    names: ['Doccia', 'Shower', 'Douche', 'Ducha', 'Dusche', '淋浴', 'دش'],
  },
  {
    idService: 36,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Shower',
    names: [
      'Doccia calda',
      'Hot shower',
      'Douche chaude',
      'Ducha caliente',
      'Warme Dusche',
      '热水淋浴',
      'دش ساخن',
    ],
  },
  {
    idService: 34,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Shower',
    names: [
      'Tabacchi/edicola',
      'Tobacconist/newsstand',
      'Tabac/presse',
      'Estanco/quiosco',
      'Tabak/Zeitungen',
      '烟草/报刊亭',
      'تبغ/صحف',
    ],
  },
  {
    idService: 38,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Parking',
    names: ['Wifi', 'Wi-Fi', 'Wi-Fi', 'Wifi', 'WLAN', '无线网络', 'واي فاي'],
  },
  {
    idService: 35,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Wc',
    names: ['Toilette', 'Toilets', 'Toilettes', 'Aseos', 'Toiletten', '卫生间', 'دورات مياه'],
  },
  {
    idService: 23,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Parking',
    names: [
      'Parcheggio',
      'Parking',
      'Parking',
      'Aparcamiento',
      'Parkplatz',
      '停车场',
      'موقف سيارات',
    ],
  },
  {
    idService: 30,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Parking',
    names: [
      'Parcheggio custodito',
      'Guarded parking',
      'Parking gardé',
      'Aparcamiento vigilado',
      'Bewachter Parkplatz',
      '有人看管停车场',
      'موقف سيارات بحراسة',
    ],
  },
  {
    idService: 7,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Parking',
    names: [
      'Parcheggio bici',
      'Bike parking',
      'Parking vélos',
      'Aparcamiento de bicis',
      'Fahrradparkplatz',
      '自行车停车处',
      'موقف دراجات',
    ],
  },
  {
    idService: 22,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Parking',
    names: [
      'Parcheggio incluso',
      'Parking included',
      'Parking inclus',
      'Aparcamiento incluido',
      'Parkplatz inklusive',
      '含停车位',
      'موقف سيارات مشمول',
    ],
  },
  {
    idService: 29,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Lock',
    names: [
      'Cassette di sicurezza',
      'Safe deposit boxes',
      'Coffres-forts',
      'Cajas de seguridad',
      'Schließfächer',
      '保险箱',
      'خزائن أمانات',
    ],
  },
  {
    idService: 8,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Cabin',
    names: [
      'Cabine',
      'Changing cabins',
      'Cabines',
      'Casetas',
      'Umkleidekabinen',
      '更衣室',
      'كبائن',
    ],
  },
  {
    idService: 21,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Translate',
    names: [
      'Personale multilingua',
      'Multilingual staff',
      'Personnel multilingue',
      'Personal multilingüe',
      'Mehrsprachiges Personal',
      '多语种员工',
      'موظفون متعددو اللغات',
    ],
  },
  {
    idService: 18,
    categoryCode: BathhouseServiceGroup.AccessibilityComfort,
    icon: 'Infirmary',
    names: [
      'Infermeria',
      'Infirmary',
      'Infirmerie',
      'Enfermería',
      'Krankenstation',
      '医务室',
      'مستوصف',
    ],
  },
  {
    idService: 4,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Soccer',
    names: [
      'Beach soccer',
      'Beach soccer',
      'Beach soccer',
      'Fútbol playa',
      'Beachsoccer',
      '沙滩足球',
      'كرة القدم الشاطئية',
    ],
  },
  {
    idService: 5,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Volleyball',
    names: [
      'Beach volley',
      'Beach volleyball',
      'Beach-volley',
      'Vóley playa',
      'Beachvolleyball',
      '沙滩排球',
      'الكرة الطائرة الشاطئية',
    ],
  },
  {
    idService: 15,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Tennis',
    names: [
      'Beach tennis',
      'Beach tennis',
      'Beach tennis',
      'Tenis playa',
      'Beachtennis',
      '沙滩网球',
      'تنس الشاطئ',
    ],
  },
  {
    idService: 17,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'TableFootball',
    names: [
      'Calcio balilla',
      'Table football',
      'Baby-foot',
      'Futbolín',
      'Tischkicker',
      '桌上足球',
      'كرة قدم الطاولة',
    ],
  },
  {
    idService: 10,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Luggage',
    names: ['Escursioni', 'Excursions', 'Excursions', 'Excursiones', 'Ausflüge', '远足', 'رحلات'],
  },
  {
    idService: 2,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Celebration',
    names: [
      'Animazione',
      'Entertainment',
      'Animation',
      'Animación',
      'Animation',
      '娱乐活动',
      'أنشطة ترفيهية',
    ],
  },
  {
    idService: 19,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Kitesurfing',
    names: [
      'Kitesurf',
      'Kitesurfing',
      'Kitesurf',
      'Kitesurf',
      'Kitesurfen',
      '风筝冲浪',
      'كايت سيرف',
    ],
  },
  {
    idService: 33,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Surfing',
    names: ['Surf', 'Surfing', 'Surf', 'Surf', 'Surfen', '冲浪', 'ركوب الأمواج'],
  },
  {
    idService: 9,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Canoe',
    names: ['Canoa', 'Canoeing', 'Canoë', 'Canoa', 'Kanu', '皮划艇', 'قوارب الكانو'],
  },
  {
    idService: 37,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'JetSki',
    names: [
      'Moto d’acqua',
      'Jet ski',
      'Jet-ski',
      'Moto acuática',
      'Jetski',
      '水上摩托',
      'دراجات مائية',
    ],
  },
  {
    idService: 20,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Motorboat',
    names: [
      'Motoscafo',
      'Motorboat',
      'Bateau à moteur',
      'Lancha motora',
      'Motorboot',
      '摩托艇',
      'قارب بمحرك',
    ],
  },
  {
    idService: 32,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Snorkel',
    names: [
      'Sub/snorkeling',
      'Diving/snorkelling',
      'Plongée/snorkeling',
      'Buceo/snorkel',
      'Tauchen/Schnorcheln',
      '潜水/浮潜',
      'غوص/سنوركل',
    ],
  },
  {
    idService: 24,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'PedalBoat',
    names: ['Pedalò', 'Pedal boat', 'Pédalo', 'Hidropedal', 'Tretboot', '脚踏船', 'قارب بدواسات'],
  },
  {
    idService: 27,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Pool',
    names: ['Piscina', 'Swimming pool', 'Piscine', 'Piscina', 'Pool', '游泳池', 'مسبح'],
  },
  {
    idService: 13,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'HotTub',
    names: [
      'Idromassaggio',
      'Hot tub',
      'Bain à remous',
      'Hidromasaje',
      'Whirlpool',
      '按摩浴池',
      'جاكوزي',
    ],
  },
  {
    idService: 16,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Playground',
    names: [
      'Area giochi',
      'Play area',
      'Aire de jeux',
      'Zona de juegos',
      'Spielplatz',
      '游乐区',
      'منطقة ألعاب',
    ],
  },
  {
    idService: 6,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'Anchor',
    names: [
      'Posto barca',
      'Boat mooring',
      "Place d'amarrage",
      'Amarre',
      'Bootsliegeplatz',
      '泊船位',
      'مرسى قوارب',
    ],
  },
  {
    idService: 11,
    categoryCode: BathhouseServiceGroup.SportActivities,
    icon: 'FitnessCenter',
    names: [
      'Palestra',
      'Gym',
      'Salle de sport',
      'Gimnasio',
      'Fitnessraum',
      '健身房',
      'صالة رياضية',
    ],
  },
  {
    idService: 3,
    categoryCode: BathhouseServiceGroup.FoodExtra,
    icon: 'Cafe',
    names: ['Bar', 'Bar', 'Bar', 'Bar', 'Bar', '酒吧', 'بار'],
  },
  {
    idService: 28,
    categoryCode: BathhouseServiceGroup.FoodExtra,
    icon: 'Restaurant',
    names: ['Ristorante', 'Restaurant', 'Restaurant', 'Restaurante', 'Restaurant', '餐厅', 'مطعم'],
  },
  {
    idService: 26,
    categoryCode: BathhouseServiceGroup.FoodExtra,
    icon: 'Pizza',
    names: ['Pizzeria', 'Pizzeria', 'Pizzeria', 'Pizzería', 'Pizzeria', '披萨店', 'مطعم بيتزا'],
  },
  {
    idService: 12,
    categoryCode: BathhouseServiceGroup.FoodExtra,
    icon: 'Cocktail',
    names: [
      'Happy hour',
      'Happy hour',
      'Happy hour',
      'Happy hour',
      'Happy Hour',
      '欢乐时光',
      'ساعة سعيدة',
    ],
  },
  {
    idService: 58,
    categoryCode: BathhouseServiceGroup.FoodExtra,
    icon: 'Leaf',
    names: [
      'Cibo vegano',
      'Vegan food',
      'Cuisine végane',
      'Comida vegana',
      'Veganes Essen',
      '纯素食品',
      'طعام نباتي',
    ],
  },
  {
    idService: 59,
    categoryCode: BathhouseServiceGroup.FoodExtra,
    icon: 'Leaf',
    names: [
      'Cibo senza glutine',
      'Gluten-free food',
      'Cuisine sans gluten',
      'Comida sin gluten',
      'Glutenfreies Essen',
      '无麸质食品',
      'طعام خالٍ من الغلوتين',
    ],
  },
  {
    idService: 25,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Pets',
    names: [
      'Animali ammessi',
      'Pets allowed',
      'Animaux acceptés',
      'Se admiten mascotas',
      'Haustiere erlaubt',
      '允许携带宠物',
      'يُسمح بالحيوانات الأليفة',
    ],
  },
  {
    idService: 40,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Person',
    names: [
      'Spiaggia per single',
      'Singles beach',
      'Plage pour célibataires',
      'Playa para solteros',
      'Singlestrand',
      '单身海滩',
      'شاطئ للعزاب',
    ],
  },
  {
    idService: 48,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'BeachUmbrella',
    names: [
      'Servizio spiaggia',
      'Beach service',
      'Service de plage',
      'Servicio de playa',
      'Strandservice',
      '海滩服务',
      'خدمة الشاطئ',
    ],
  },
  {
    idService: 53,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Rainbow',
    names: [
      'Spiaggia LGBT',
      'LGBT beach',
      'Plage LGBT',
      'Playa LGBT',
      'LGBT-Strand',
      'LGBT 海滩',
      'شاطئ مجتمع الميم',
    ],
  },
  {
    idService: 44,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'VolumeOff',
    names: [
      'Spiaggia del silenzio',
      'Quiet beach',
      'Plage du silence',
      'Playa del silencio',
      'Ruhestrand',
      '静音海滩',
      'شاطئ هادئ',
    ],
  },
  {
    idService: 49,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Family',
    names: [
      'Spiaggia per famiglie',
      'Family beach',
      'Plage familiale',
      'Playa familiar',
      'Familienstrand',
      '家庭海滩',
      'شاطئ عائلي',
    ],
  },
  {
    idService: 56,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'PalmTree',
    names: [
      'Spiaggia naturista',
      'Naturist beach',
      'Plage naturiste',
      'Playa nudista',
      'FKK-Strand',
      '天体海滩',
      'شاطئ للعراة',
    ],
  },
  {
    idService: 39,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Inventory',
    names: [
      'Pacchetti all inclusive',
      'All-inclusive packages',
      'Formules tout compris',
      'Paquetes todo incluido',
      'All-inclusive-Pakete',
      '全包套餐',
      'باقات شاملة',
    ],
  },
  {
    idService: 45,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Elderly',
    names: [
      'Spiaggia per anziani',
      'Beach for seniors',
      'Plage pour seniors',
      'Playa para mayores',
      'Seniorenstrand',
      '老年人海滩',
      'شاطئ لكبار السن',
    ],
  },
  {
    idService: 52,
    categoryCode: BathhouseServiceGroup.Beach,
    icon: 'Fan',
    names: [
      'Ventilatore sotto l’ombrellone',
      'Fan under the umbrella',
      'Ventilateur sous le parasol',
      'Ventilador bajo la sombrilla',
      'Ventilator unter dem Sonnenschirm',
      '遮阳伞下风扇',
      'مروحة تحت المظلة',
    ],
  },
];

/** Invented; they are also at the top of "Stampa preconto" and "Stampa scontrino". */
let generalInformation: BathhouseGeneralInformation = {
  ...new BathhouseGeneralInformation(),
  bathhouseName: 'Bagno Riva',
  address: 'Via della riva, 1',
  postalCode: '20002',
  city: 'Rimini',
  province: 'RN',
  phone: '3331111111',
  email: 'bagnoriva@example.com',
};

/** Hours before the arrival of the cancellation fees saved on the property, which no page shows. */
let cancellationPenaltyHours: readonly number[] = [48, 72];
let idOfferedServices = new Set<number>();

/**
 * `GET /api/catalog/property-info/bathhouse-configuration-general`: the general information of the
 * property of the token, for the tab "Informazioni generali": name, address and contacts, the rest
 * empty until saved, except `isFreeCancellation` false and `petPolicy` OnRequest, as the backend for a
 * bathhouse without a card. 401 without a valid access token. The version covers all of it, what the
 * save of the tab writes.
 */
export const bathhouseConfigurationGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  return versionedAnswer(request, generalInformation);
};

/**
 * `GET /api/catalog/property-info/bathhouse-configuration-services`: the services of the catalogue
 * the page shows, in the order of the categories and then of the services, with the name in the
 * language of `Accept-Language`; offered by the property of the token as last saved, none at the
 * start; the version covers only which services are offered (`offeredServices`), not the names. 401
 * without a valid access token.
 */
export const bathhouseConfigurationServicesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const language = SERVICE_LANGUAGES.indexOf(
    request.headers.get('Accept-Language') as (typeof SERVICE_LANGUAGES)[number],
  );
  const services: BathhouseServiceItem[] = SERVICES.map(
    ({ idService, categoryCode, icon, names }) => ({
      idService,
      name: names[Math.max(language, 0)],
      categoryCode,
      iconUrl: completeLink(`/assets/images/BathhouseConfiguration_${icon}.svg`),
      isSelected: idOfferedServices.has(idService),
    }),
  );
  const answer: BathhouseSelectedServices = { services, version: versionOf(offeredServices()) };
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(300));
};

/** What the save of the services writes: whether the property offers each service of the page. */
function offeredServices(): Pick<BathhouseServiceItem, 'idService' | 'isSelected'>[] {
  return SERVICES.map(({ idService }) => ({
    idService,
    isSelected: idOfferedServices.has(idService),
  }));
}

/** The backend's limits of the texts of the general information (Descrizione and Regolamento on their HTML). */
const GENERAL_TEXT_LIMITS: Partial<Record<keyof BathhouseGeneralInformation, number>> = {
  bathhouseName: MAX_BATHHOUSE_TEXT_LENGTH,
  address: MAX_BATHHOUSE_TEXT_LENGTH,
  postalCode: MAX_BATHHOUSE_POSTAL_CODE_LENGTH,
  city: MAX_BATHHOUSE_TEXT_LENGTH,
  province: MAX_BATHHOUSE_TEXT_LENGTH,
  region: MAX_BATHHOUSE_TEXT_LENGTH,
  email: MAX_EMAIL_LENGTH,
  website: MAX_BATHHOUSE_TEXT_LENGTH,
  facebook: MAX_BATHHOUSE_TEXT_LENGTH,
  instagram: MAX_BATHHOUSE_TEXT_LENGTH,
  description: MAX_BACKEND_RICH_TEXT_LENGTH,
  regulation: MAX_BACKEND_RICH_TEXT_LENGTH,
};

/** Fields the backend takes only as web addresses, saved with `https://` when written without it. */
const WEB_ADDRESS_FIELDS = [
  'website',
  'facebook',
  'instagram',
] as const satisfies readonly (keyof BathhouseGeneralInformation)[];

/**
 * `POST /api/catalog/property-info/save-bathhouse-configuration-general` with every field of the
 * tab, for the property of the token: keeps them (until the page is reloaded). 204 without a body,
 * with the new version in its `ETag`; 400 with an error per field, as the backend: no name, a text
 * over its limit (`GENERAL_TEXT_LIMITS`), an email that is not one, a phone or WhatsApp number that
 * is not digits and spaces up to 32 characters (see `phoneErrors`), a website, Facebook or Instagram
 * that is not a web address (kept with `https://` in front when written without it), a country code not of 2
 * letters, a time not `HH:mm`, no `isFreeCancellation`, notice hours with `isFreeCancellation`
 * false and not one of `NOTICE_HOURS` (two errors when both), no `petPolicy` of `PetPolicy`, a
 * `closingTime` not after the `openingTime`; 409 `resource.version_conflict` when `If-Match` is not
 * the version of the information; 422 catalog.country_not_found for a country not in the list; 422
 * catalog.notice_exceeds_penalty with the hours of the shortest fee when a free cancellation's notice
 * reaches one (`cancellationPenaltyHours`, emptied by a save without free cancellation); 401 without a
 * valid access token.
 */
export const saveBathhouseConfigurationGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<BathhouseGeneralInformation>;
  const errors: MockFieldError[] = [];
  if (typeof body.bathhouseName !== 'string' || !body.bathhouseName.trim()) {
    errors.push({ field: 'bathhouseName', code: ApiErrorCode.ValidationRequired });
  }
  for (const [field, max] of Object.entries(GENERAL_TEXT_LIMITS)) {
    const value = body[field as keyof BathhouseGeneralInformation];
    if (typeof value === 'string' && value.length > max) {
      errors.push({ field, code: ApiErrorCode.ValidationMaxLength, args: { max, min: 0 } });
    }
  }
  if (
    typeof body.email === 'string' &&
    body.email &&
    body.email.length <= MAX_EMAIL_LENGTH &&
    !isEmailAddress(body.email)
  ) {
    errors.push({ field: 'email', code: ApiErrorCode.ValidationEmail });
  }
  for (const field of WEB_ADDRESS_FIELDS) {
    const value = body[field];
    if (
      typeof value === 'string' &&
      value.trim() &&
      value.length <= MAX_BATHHOUSE_TEXT_LENGTH &&
      !isWebAddress(value)
    ) {
      errors.push({ field, code: ApiErrorCode.ValidationInvalid });
    }
  }
  errors.push(...phoneErrors('phone', body.phone), ...phoneErrors('whatsapp', body.whatsapp));
  if (typeof body.country === 'string' && body.country.length !== COUNTRY_CODE_LENGTH) {
    errors.push({
      field: 'country',
      code: ApiErrorCode.ValidationInvalid,
      args: { min: COUNTRY_CODE_LENGTH, max: COUNTRY_CODE_LENGTH },
    });
  }
  if (body.openingTime !== null && body.openingTime !== undefined && !isTime(body.openingTime)) {
    errors.push({ field: 'openingTime', code: ApiErrorCode.ValidationInvalid });
  }
  if (body.closingTime !== null && body.closingTime !== undefined && !isTime(body.closingTime)) {
    errors.push({ field: 'closingTime', code: ApiErrorCode.ValidationInvalid });
  }
  if (typeof body.isFreeCancellation !== 'boolean') {
    errors.push({ field: 'isFreeCancellation', code: ApiErrorCode.ValidationRequired });
  }
  const hours = body.cancellationNoticeHours;
  if (body.isFreeCancellation === false && hours !== null && hours !== undefined) {
    errors.push({ field: 'cancellationNoticeHours', code: ApiErrorCode.ValidationInvalid });
  }
  if (typeof hours === 'number' && !NOTICE_HOURS.includes(hours)) {
    errors.push({ field: 'cancellationNoticeHours', code: ApiErrorCode.ValidationInvalid });
  }
  if (!Object.values<unknown>(PetPolicy).includes(body.petPolicy)) {
    errors.push({ field: 'petPolicy', code: ApiErrorCode.ValidationInvalid });
  }
  if (
    isTime(body.openingTime) &&
    isTime(body.closingTime) &&
    body.closingTime <= body.openingTime
  ) {
    errors.push({
      field: 'closingTime',
      code: ApiErrorCode.ValidationOutOfRange,
      args: { value: `${body.openingTime}:00` },
    });
  }
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const conflict = versionConflict(request, generalInformation);
  if (conflict) {
    return conflict;
  }
  const country = body.country?.toUpperCase();
  if (country && !COUNTRY_CODES.some((code) => code === country)) {
    return problem(request, 422, ApiErrorCode.CatalogCountryNotFound);
  }
  const reached =
    body.isFreeCancellation && typeof hours === 'number'
      ? cancellationPenaltyHours.filter((penaltyHours) => penaltyHours <= hours)
      : [];
  if (reached.length) {
    return problem(request, 422, ApiErrorCode.CatalogNoticeExceedsPenalty, {
      args: { hours: Math.min(...reached) },
    });
  }
  if (!body.isFreeCancellation) {
    cancellationPenaltyHours = [];
  }
  generalInformation = onlyFieldsOf(BathhouseGeneralInformation, {
    ...generalInformation,
    ...body,
    website: withWebScheme(body.website ?? null),
    facebook: withWebScheme(body.facebook ?? null),
    instagram: withWebScheme(body.instagram ?? null),
  });
  return savedWithVersion(request, generalInformation);
};

/** `HH:mm` on 24 hours, as the backend wants the opening hours. */
function isTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_PATTERN.test(value);
}

const TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

/** A phone number of the property as the backend checks it: at most 32 characters, only digits and spaces. */
function phoneErrors(field: string, value: unknown): MockFieldError[] {
  if (value === null || value === undefined) {
    return [];
  }
  if (typeof value !== 'string') {
    return [{ field, code: ApiErrorCode.ValidationPhone }];
  }
  if (value.length > MAX_BATHHOUSE_PHONE_LENGTH) {
    return [
      {
        field,
        code: ApiErrorCode.ValidationMaxLength,
        args: { max: MAX_BATHHOUSE_PHONE_LENGTH, min: 0 },
      },
    ];
  }
  return /^[0-9 ]*$/.test(value) ? [] : [{ field, code: ApiErrorCode.ValidationPhone }];
}

/**
 * `POST /api/catalog/property-info/save-bathhouse-configuration-services` with `services`, every
 * service the tab read, each with `isSelected`: a service is offered or not as its `isSelected`
 * says, a service not in the list stays as it was (until the page is reloaded). 204 without a body,
 * with the new version in its `ETag`; first 400 without `services` (never read as `[]`), with more
 * than 200 or a repeated `idService`, with an `isSelected` that is not true or false in an element;
 * then 409 `resource.version_conflict` when `If-Match` is not the version of the services offered;
 * then 404 for a null element, one without `idService` or with a service that does not exist; 401
 * without a valid access token.
 */
export const saveBathhouseConfigurationServicesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as { services?: unknown };
  if (!Array.isArray(body.services)) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'services', code: ApiErrorCode.ValidationRequired }],
    });
  }
  const services = body.services as (BathhouseServiceItem | null)[];
  const idServices = services.flatMap((service) =>
    service?.idService === undefined || service.idService === null ? [] : [service.idService],
  );
  const errors: MockFieldError[] = [];
  if (
    services.length > MAX_SAVED_SERVICE_QUANTITY ||
    new Set(idServices).size !== idServices.length
  ) {
    errors.push({ field: 'services', code: ApiErrorCode.ValidationInvalid });
  }
  services.forEach((service, index) => {
    if (service !== null && typeof service.isSelected !== 'boolean') {
      errors.push({
        field: `services[${index}].isSelected`,
        code: ApiErrorCode.ValidationRequired,
      });
    }
  });
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const conflict = versionConflict(request, offeredServices());
  if (conflict) {
    return conflict;
  }
  if (!services.every((service) => isServiceId(service?.idService))) {
    return resourceNotFound(request);
  }
  const offered = new Set(idOfferedServices);
  for (const { idService, isSelected } of services as BathhouseServiceItem[]) {
    if (isSelected) {
      offered.add(idService as number);
    } else {
      offered.delete(idService as number);
    }
  }
  idOfferedServices = offered;
  return savedWithVersion(request, offeredServices());
};

function isServiceId(value: unknown): value is number {
  return SERVICES.some(({ idService }) => idService === value);
}

/**
 * `POST /api/catalog/property-info/save-bathhouse-configuration-media` with `virtualTourUrl` (null
 * or empty removes it), `latitude` and `longitude` (both or neither) of the property of the token:
 * keeps them (until the page is reloaded). 204 without a body, with the new version in its `ETag`;
 * 400 with an error per field for a link that is not http or https or longer than 500 characters, a
 * coordinate out of range or only one of the two; 409 `resource.version_conflict` when `If-Match`
 * is not the version of these three fields; 401 without a valid access token.
 */
export const saveBathhouseConfigurationMediaMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<Record<keyof BathhouseMediaRequest, unknown>>;
  const link =
    typeof body.virtualTourUrl === 'string' && body.virtualTourUrl ? body.virtualTourUrl : null;
  const latitude = typeof body.latitude === 'number' ? body.latitude : null;
  const longitude = typeof body.longitude === 'number' ? body.longitude : null;
  const errors: MockFieldError[] = [];
  if (link && link.length > MAX_VIRTUAL_TOUR_URL_LENGTH) {
    errors.push({
      field: 'virtualTourUrl',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: MAX_VIRTUAL_TOUR_URL_LENGTH, min: 0 },
    });
  } else if (link && !isHttpLink(link)) {
    errors.push({ field: 'virtualTourUrl', code: ApiErrorCode.ValidationInvalid });
  }
  errors.push(
    ...coordinateErrors('latitude', latitude, longitude, MAX_LATITUDE),
    ...coordinateErrors('longitude', longitude, latitude, MAX_LONGITUDE),
  );
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const conflict = versionConflict(request, mediaFields());
  if (conflict) {
    return conflict;
  }
  bathhouseMedia = { ...bathhouseMedia, virtualTourUrl: link, latitude, longitude };
  return savedWithVersion(request, mediaFields());
};

/** What the save of the Media tab writes: photos and PDFs have their own calls. */
function mediaFields(): BathhouseMediaRequest {
  const { virtualTourUrl, latitude, longitude } = bathhouseMedia;
  return { virtualTourUrl, latitude, longitude };
}

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

/** As the backend: within ±`max`, and given only together with the other coordinate. */
function coordinateErrors(
  field: keyof BathhouseMediaRequest,
  value: number | null,
  other: number | null,
  max: number,
): MockFieldError[] {
  if (value === null) {
    return other === null ? [] : [{ field, code: ApiErrorCode.ValidationRequired }];
  }
  return Math.abs(value) > max
    ? [{ field, code: ApiErrorCode.ValidationOutOfRange, args: { from: -max, to: max } }]
    : [];
}

function isHttpLink(link: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(link).protocol);
  } catch {
    return false;
  }
}

/** Complete links, as the backend gives them: here files of the app, on its own origin. */
function completeLink(path: string): string {
  return new URL(path, globalThis.location.origin).href;
}

/** The media of the property of the token: the Media tab reads them and its uploads change them. */
let bathhouseMedia: BathhouseMedia = {
  mainPhotoUrl: completeLink('/assets/images/hub/hero-beach-desktop.webp'),
  photos: [
    {
      idPhoto: '0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01',
      url: completeLink('/assets/images/hub/hero-beach-mobile-863.webp'),
    },
    {
      idPhoto: '0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02',
      url: completeLink('/assets/images/hub/hero-beach-mobile-1290.webp'),
    },
  ],
  virtualTourUrl: 'https://tour.example.com/lido-demo',
  latitude: 44.063812,
  longitude: 12.580143,
  priceListPdfUrl: 'https://files.example.com/lido-demo/listino-prezzi.pdf',
  priceListPdfFileName: 'listino-prezzi.pdf',
  menuPdfUrl: null,
  menuPdfFileName: null,
};
const MAX_PHOTO_BYTES = MAX_IMAGE_UPLOAD_MEGABYTES * MEGABYTE;
const MAX_PDF_BYTES = MAX_BATHHOUSE_PDF_MEGABYTES * MEGABYTE;

/**
 * `GET /api/catalog/property-info/bathhouse-configuration-media`: links of the main photo, of the
 * gallery (in order), of the virtual tour and of the two PDF documents of the property of the
 * token, with the version of what the save of the tab writes (`mediaFields`): uploads do not change
 * it. 401 without a valid access token.
 */
export const bathhouseConfigurationMediaMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const answer: BathhouseSelectedMedia = {
    ...structuredClone(bathhouseMedia),
    version: versionOf(mediaFields()),
  };
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(300));
};

/**
 * `POST /api/catalog/property-info/main-photo` with the image in the multipart field `file`: it
 * becomes the main photo (an object URL stands for the address of the backend's storage). 422
 * catalog.invalid_image for a type other than png, jpeg or webp, an empty file or one over 5 MB; 401 without a
 * valid access token. Like every call of `property-info`, it answers with the public card, here
 * only its media.
 */
export const uploadBathhouseMainPhotoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  withImage(request, (image) => {
    bathhouseMedia = { ...bathhouseMedia, mainPhotoUrl: URL.createObjectURL(image) };
    return propertyInfoAnswer(request);
  });

/** `DELETE /api/catalog/property-info/main-photo`: no main photo any more. 401 without a token. */
export const deleteBathhouseMainPhotoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  bathhouseMedia = { ...bathhouseMedia, mainPhotoUrl: null };
  return propertyInfoAnswer(request);
};

/**
 * `POST /api/catalog/property-info/photos` with the image in the multipart field `file`: added at
 * the end of the gallery. 422 catalog.invalid_image as for the main photo, catalog.gallery_full
 * with 30 photos already; 401 without a valid access token.
 */
export const addBathhousePhotoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  withImage(request, (image) => {
    if (bathhouseMedia.photos.length >= MAX_BATHHOUSE_PHOTO_QUANTITY) {
      return problem(request, 422, ApiErrorCode.CatalogGalleryFull, {
        args: { max: MAX_BATHHOUSE_PHOTO_QUANTITY },
      });
    }
    bathhouseMedia = {
      ...bathhouseMedia,
      photos: [
        ...bathhouseMedia.photos,
        { idPhoto: crypto.randomUUID(), url: URL.createObjectURL(image) },
      ],
    };
    return propertyInfoAnswer(request);
  });

/**
 * `DELETE /api/catalog/property-info/photos/{id}`: the photo leaves the gallery. 404
 * catalog.photo_not_found for an id that is not in it; 401 without a valid access token.
 */
export const deleteBathhousePhotoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const idPhoto = decodeURIComponent(request.url.split('/').pop() ?? '');
  if (!bathhouseMedia.photos.some((photo) => photo.idPhoto === idPhoto)) {
    return problem(request, 404, ApiErrorCode.CatalogPhotoNotFound);
  }
  bathhouseMedia = {
    ...bathhouseMedia,
    photos: bathhouseMedia.photos.filter((photo) => photo.idPhoto !== idPhoto),
  };
  return propertyInfoAnswer(request);
};

/**
 * `POST /api/catalog/property-info/documents/{price-list|menu}` with the PDF in the multipart field
 * `file`: it replaces the one of that document. 422 catalog.invalid_pdf for another type, an empty
 * file or one over 10 MB; 404 without a body for another document; 401 without a valid access token.
 */
export const uploadBathhouseDocumentMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const document = documentOf(request);
  if (!document) {
    return notFoundWithoutBody(request);
  }
  const pdf = request.body instanceof FormData ? request.body.get('file') : null;
  if (!(pdf instanceof File) || !isUploadable(pdf, PDF_UPLOAD_TYPES, MAX_BATHHOUSE_PDF_MEGABYTES)) {
    return problem(request, 422, ApiErrorCode.CatalogInvalidPdf, {
      args: { maxBytes: MAX_PDF_BYTES, contentTypes: PDF_UPLOAD_TYPES },
    });
  }
  setDocument(document, URL.createObjectURL(pdf), pdf.name);
  return propertyInfoAnswer(request);
};

/**
 * `DELETE /api/catalog/property-info/documents/{price-list|menu}`: the document has no PDF any more.
 * 404 without a body for another document; 401 without a valid access token.
 */
export const deleteBathhouseDocumentMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const document = documentOf(request);
  if (!document) {
    return notFoundWithoutBody(request);
  }
  setDocument(document, null, null);
  return propertyInfoAnswer(request);
};

function withImage(
  request: HttpRequest<unknown>,
  keep: (image: File) => Observable<HttpEvent<unknown>>,
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const image = request.body instanceof FormData ? request.body.get('file') : null;
  if (
    !(image instanceof File) ||
    !isUploadable(image, IMAGE_UPLOAD_TYPES, MAX_IMAGE_UPLOAD_MEGABYTES)
  ) {
    return problem(request, 422, ApiErrorCode.CatalogInvalidImage, {
      args: { maxBytes: MAX_PHOTO_BYTES, contentTypes: IMAGE_UPLOAD_TYPES },
    });
  }
  return keep(image);
}

/** The last part of `/property-info/documents/{document}`, if it is one of the two. */
function documentOf(request: HttpRequest<unknown>): BathhouseDocument | undefined {
  const code = request.url.split('/').pop();
  return Object.values(BathhouseDocument).find((document) => document === code);
}

function setDocument(document: BathhouseDocument, url: string | null, name: string | null): void {
  bathhouseMedia =
    document === BathhouseDocument.PriceList
      ? { ...bathhouseMedia, priceListPdfUrl: url, priceListPdfFileName: name }
      : { ...bathhouseMedia, menuPdfUrl: url, menuPdfFileName: name };
}

/** The public card as `property-info` answers it: here only the media, the fields the tab reads. */
function propertyInfoAnswer(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
  const documentOfLink = (
    url: string | null,
    fileName: string | null,
  ): PropertyInfoDocument | null => (url ? { fileName: fileName ?? 'documento.pdf', url } : null);
  const body: PropertyInfoMedia = {
    mainPhotoUrl: bathhouseMedia.mainPhotoUrl,
    photos: bathhouseMedia.photos.map(({ idPhoto, url }, index) => ({
      id: idPhoto,
      url,
      sortOrder: index,
    })),
    virtualTourUrl: bathhouseMedia.virtualTourUrl,
    latitude: bathhouseMedia.latitude,
    longitude: bathhouseMedia.longitude,
    priceListPdf: documentOfLink(
      bathhouseMedia.priceListPdfUrl,
      bathhouseMedia.priceListPdfFileName,
    ),
    menuPdf: documentOfLink(bathhouseMedia.menuPdfUrl, bathhouseMedia.menuPdfFileName),
  };
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(600));
}

/**
 * 200 with the data of a tab and their version: the save of the tab sends it back in `If-Match`.
 */
function versionedAnswer<T extends object>(
  request: HttpRequest<unknown>,
  data: T,
  withoutVersion: object = {},
): Observable<HttpEvent<unknown>> {
  return of(
    new HttpResponse({
      status: 200,
      url: request.url,
      body: { ...structuredClone(data), ...withoutVersion, version: versionOf(data) },
    }),
  ).pipe(delay(300));
}

type BarServiceRow = BarServiceItem & { propertyId: number };

const BAR_SERVICES: BarServiceRow[] = (
  [
    ['01', 'Caffè', BarServiceCategory.Bar, 1],
    ['02', 'Croissant', BarServiceCategory.Desserts, 1.4],
    ['03', 'Panino', BarServiceCategory.SandwichShop, 3],
    ['04', 'Succo di frutta', BarServiceCategory.Drinks, 2],
    ['05', 'Pizza', BarServiceCategory.Pizzeria, 3],
    ['06', 'Sfoglia', BarServiceCategory.Desserts, 1.3],
    ['07', 'Bibita lattina', BarServiceCategory.Drinks, 2.5],
    ['08', 'Acqua naturale 1L', BarServiceCategory.Drinks, 1.2],
    ['09', 'Acqua frizzante 1L', BarServiceCategory.Drinks, 1.2],
    ['10', 'Schiacciata', BarServiceCategory.SandwichShop, 3],
    ['11', 'Tramezzino', BarServiceCategory.SandwichShop, 2.8],
    ['12', 'Gelato', BarServiceCategory.IceCreamShop, 2.5],
  ] as const
).map(([suffix, serviceName, category, price]) => ({
  propertyId: 1,
  idBarService: `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c${suffix}`,
  serviceName,
  category,
  price,
}));

/**
 * The data of the add panel of a bar service, by id: those created with the panel and Caffè; the
 * other example rows get theirs from the list (see `detailsOf`).
 */
const BAR_SERVICE_DETAILS = new Map<string, BarServiceAddItemRequest>([
  [
    '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01',
    Object.assign(new BarServiceAddItemRequest(), {
      translations: [
        { language: Language.It, serviceName: 'Caffè', description: 'Espresso in tazzina.' },
        { language: Language.En, serviceName: 'Coffee', description: 'Espresso in a small cup.' },
      ],
      category: BarServiceCategory.Bar,
      icon: BarServiceIcon.Coffee,
      isHighlighted: true,
      price: 1,
      vatRate: 10,
      variants: [{ variantName: 'Doppio', price: 0.8 }],
      isPeriodPricingEnabled: true,
      periodPrices: [{ idPeriod: 0, price: 1.2 }],
      isOnlinePurchaseEnabled: true,
      bookingOptions: [
        {
          dateFrom: '2026-07-01T00:00:00.000Z',
          dateTo: '2027-08-31T00:00:00.000Z',
          managementStartTime: '08:00',
          managementEndTime: '12:00',
          onlineStartTime: '08:30',
          onlineEndTime: '11:30',
          maxBookingPerHourQuantity: 20,
          maxBookingPerDayQuantity: 80,
          weekdays: [],
          maxPerSlot: null,
          intervalMinutes: 30,
          minItemPerBookingQuantity: 1,
          maxItemPerBookingQuantity: 4,
        },
      ],
    }),
  ],
  [
    '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02',
    Object.assign(new BarServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: 'Croissant',
          description: 'Crema, cioccolato o vuoto.',
        },
      ],
      category: BarServiceCategory.Desserts,
      icon: BarServiceIcon.Croissant,
      price: 1.4,
      vatRate: 10,
      variants: [
        { variantName: 'Crema', price: 0.2 },
        { variantName: 'Cioccolato', price: 0.2 },
        { variantName: 'Integrale', price: 0 },
      ],
    }),
  ],
  [
    '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c10',
    Object.assign(new BarServiceAddItemRequest(), {
      translations: [
        { language: Language.It, serviceName: 'Schiacciata', description: 'Farcita al momento.' },
      ],
      category: BarServiceCategory.SandwichShop,
      icon: BarServiceIcon.Sandwich,
      price: 3,
      vatRate: 10,
      idSectors: ['5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01', DELETED_SECTOR],
    }),
  ],
]);

/** The uploaded images, by id of the service or of the automatic price. */
const SERVICE_IMAGES = new Map<string, string>([
  ['8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c05', '/assets/images/hub/hero-beach-mobile-863.webp'],
  ['9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d03', '/assets/images/hub/hero-beach-mobile-1290.webp'],
  ['4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a03', '/assets/images/hub/hero-beach-desktop.webp'],
  ['7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d02', '/assets/images/hub/hero-beach-mobile-863.webp'],
]);

function detailsOf(row: BarServiceRow): BarServiceAddItemRequest {
  return (
    BAR_SERVICE_DETAILS.get(row.idBarService ?? '') ??
    Object.assign(new BarServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: row.serviceName,
          description: 'Servito al bar dello stabilimento.',
        },
      ],
      category: row.category,
      price: row.price,
      vatRate: 10,
    })
  );
}

/** The bar service of the `idBarService` of the query string, if it exists. */
function requestedBarService(request: HttpRequest<unknown>): BarServiceRow | undefined {
  const idBarService = request.params.get('idBarService');
  return BAR_SERVICES.find((row) => row.idBarService === idBarService);
}

/**
 * `GET /api/catalog/services/get-bar-service-general-info?idBarService=…`: the Info Generali tab of the edit
 * panel. 200 with `BarServiceSelectedGeneralInfo` and the version of the tab, only the languages
 * written and the uploaded image, which the version does not cover; 401 without a valid access
 * token; 404 `service.not_found` for an unknown id.
 */
export const barServiceGeneralInfoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedBarService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const imageUrl = SERVICE_IMAGES.get(row.idBarService ?? '');
  return versionedAnswer(request, barGeneralInfoOf(row), {
    imageUrl: imageUrl ? completeLink(imageUrl) : null,
  });
};

/**
 * What `GET /api/catalog/services/get-bar-service-general-info` answers besides the version and the
 * image: the version covers it.
 */
function barGeneralInfoOf(
  row: BarServiceRow,
): Omit<BarServiceSelectedGeneralInfo, 'imageUrl' | 'version'> {
  const details = detailsOf(row);
  return {
    idBarService: row.idBarService,
    defaultLanguage: details.defaultLanguage ?? Language.It,
    translations: details.translations.filter(
      ({ serviceName, description }) => serviceName || description,
    ),
    category: details.category,
    icon: details.icon,
    isHighlighted: details.isHighlighted,
  };
}

/**
 * `GET /api/catalog/services/get-bar-service-prices?idBarService=…`: the Prezzi tab of the edit panel. 200
 * with `BarServiceSelectedPrices` and the version of the tab, a price only for the periods that
 * have one; 401 without a valid access token; 404 `service.not_found` for an unknown id.
 */
export const barServicePricesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedBarService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  return versionedAnswer(request, barPricesOf(row));
};

/**
 * What `GET /api/catalog/services/get-bar-service-prices` answers besides the version: the version covers
 * it.
 */
function barPricesOf(row: BarServiceRow): Omit<BarServiceSelectedPrices, 'version'> {
  const details = detailsOf(row);
  return {
    price: details.price,
    vatRate: details.vatRate,
    variants: details.variants,
    isPeriodPricingEnabled: details.isPeriodPricingEnabled,
    periodPrices: details.periodPrices.filter(
      ({ idPeriod, price }) => price !== null && isPeriodOfSeason(idPeriod),
    ),
    idSectors: details.idSectors,
    isOnlinePurchaseEnabled: details.isOnlinePurchaseEnabled,
  };
}

/**
 * `GET /api/catalog/services/get-bar-service-booking-options?idBarService=…`: the Prenotazioni tab of the
 * edit panel, `{ bookingOptions, version }`: the booking options (an empty array when there are
 * none) and the version of the tab. 401 without a valid access token; 404 `service.not_found` for
 * an unknown id.
 */
export const barServiceBookingOptionsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedBarService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  return versionedAnswer(request, barBookingOptionsOf(row));
};

/**
 * What `GET /api/catalog/services/get-bar-service-booking-options` answers besides the version: the version
 * covers it.
 */
function barBookingOptionsOf(
  row: BarServiceRow,
): Omit<BarServiceSelectedBookingOptions, 'version'> {
  return { bookingOptions: detailsOf(row).bookingOptions };
}

function copyImage(id: string, idCopy: string): void {
  const image = SERVICE_IMAGES.get(id);
  if (image) {
    SERVICE_IMAGES.set(idCopy, image);
  }
}

/** As `ServiceSaleItem.MaxVariants`. */
const MAX_VARIANT_QUANTITY = 50;

/** The VAT of the element, or of its availabilities, still allowed; no period or sector deleted. */
function copyError(
  vatRates: readonly (number | null)[],
  idSectors: readonly string[],
  idPeriods: readonly (number | null)[] = [],
): MockCopyError | null {
  if (!vatRates.every((vatRate) => vatRate === null || VAT_RATES.includes(vatRate))) {
    return { code: ApiErrorCode.ServiceDuplicateVatRateNotAllowed, args: { rates: VAT_RATES } };
  }
  if (!idPeriods.every(isPeriodOfSeason)) {
    return { code: ApiErrorCode.ServiceDuplicatePeriodNotFound, args: {} };
  }
  return idSectors.every(isSectorOfProperty)
    ? null
    : { code: ApiErrorCode.ServiceDuplicateSectorNotFound, args: {} };
}

function idPeriodsOf(periodPrices: readonly ServicePeriodPrice[]): (number | null)[] {
  return periodPrices.filter(({ price }) => price !== null).map(({ idPeriod }) => idPeriod);
}

const BAR_SERVICE_SORT_FIELDS = ['serviceName', 'category', 'price'] as const;

const BAR_SERVICE_TABLE = {
  rows: BAR_SERVICES,
  idField: 'idBarService' as const,
  details: BAR_SERVICE_DETAILS,
  detailsOf,
  notFoundCode: ApiErrorCode.ServiceNotFound,
  copyMore: copyImage,
  deleteMore: leaveAutomaticPrices,
  copyError: ({ vatRate, idSectors, periodPrices }: BarServiceAddItemRequest) =>
    copyError([vatRate], idSectors, idPeriodsOf(periodPrices)),
};

/** `POST /api/catalog/services/bar-service-list`: one page of the bar services (see `serviceListAnswer`). */
export const barServiceListMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> =>
  serviceListAnswer(request, BAR_SERVICE_TABLE, BarServiceItem, BAR_SERVICE_SORT_FIELDS, {
    category: Object.values(BarServiceCategory),
  });

/** The description, in the language given, and the image of a service of any kind, or its icon. */
function shownDetailsOf<Icon>(
  idService: string | null,
  { translations, icon }: { translations: readonly ServiceTranslation[]; icon: Icon | null },
  language: string,
): { description: string | null; icon: Icon | null; imageUrl: string | null } {
  const translation =
    translations.find((other) => other.language === language) ??
    translations.find((other) => other.language === Language.It);
  const imageUrl = SERVICE_IMAGES.get(idService ?? '') ?? null;
  return {
    description: translation?.description ?? null,
    icon: imageUrl ? null : icon,
    imageUrl,
  };
}

function reservationBarServiceOf(row: BarServiceRow, language: string): ReservationBarServiceItem {
  const details = detailsOf(row);
  return {
    idBarService: row.idBarService,
    serviceName: shownName(BAR_SERVICE_TABLE, row, language),
    category: row.category,
    price: row.price,
    ...shownDetailsOf(row.idBarService, details, language),
    variants: details.variants,
  };
}

function reservationStandardServiceOf(
  row: StandardServiceRow,
  language: string,
): ReservationStandardServiceItem {
  return {
    idStandardService: row.idStandardService,
    serviceName: shownName(STANDARD_SERVICE_TABLE, row, language),
    price: row.price,
    ...shownDetailsOf(row.idStandardService, standardDetailsOf(row), language),
  };
}

/** The hourly service of `row` with what of it can be booked on `date`. */
function reservationHourlyServiceOf(
  row: HourlyServiceRow,
  date: string,
  language: string,
): ReservationHourlyServiceItem {
  const details = hourlyDetailsOf(row);
  return {
    idHourlyService: row.idHourlyService,
    serviceName: shownName(HOURLY_SERVICE_TABLE, row, language),
    ...shownDetailsOf(row.idHourlyService, details, language),
    availabilities: hourlyAvailabilitiesOn(details, date)
      .map((option) => ({
        startTime: withSeconds(option.startTime),
        endTime: withSeconds(option.endTime),
        timeSlots: timeSlotsToBook(option, details.price).map(
          ({ idTimeSlot, durationMinutes, price }): ReservationHourlyTimeSlot => ({
            idTimeSlot,
            durationMinutes,
            price,
            startTimes: startTimesOf(option, durationMinutes),
          }),
        ),
      }))
      .filter(({ timeSlots }) => timeSlots.length),
  };
}

/** Those of the booking option that covers the day, otherwise those of the Prezzi tab, of any period. */
function hourlyAvailabilitiesOn(
  details: HourlyServiceAddItemRequest,
  date: string,
): ServiceAvailabilityOption[] {
  const option = details.bookingOptions.find(
    ({ dateFrom, dateTo, availabilityOptions }) =>
      availabilityOptions.length > 0 &&
      (!dateFrom || dateFrom.slice(0, 10) <= date) &&
      (!dateTo || date <= dateTo.slice(0, 10)),
  );
  const weekday = new Date(date).getUTCDay() || 7;
  return (option?.availabilityOptions ?? priceAvailabilitiesOf(details)).filter(
    ({ daysOfWeek }) => !daysOfWeek.length || daysOfWeek.includes(weekday),
  );
}

export interface TimeSlotToBook {
  idTimeSlot: string;
  durationMinutes: number;
  price: number | null;
  maxQuantity: number | null;
}

/** The time slots on of an availability, the shortest first; without a price, that of the service. */
function timeSlotsToBook(
  option: ServiceAvailabilityOption,
  servicePrice: number | null,
): TimeSlotToBook[] {
  return timeSlotsOf(option)
    .flatMap(({ idTimeSlot, timeSlot, durationMinutes }) => {
      const isCustom = timeSlot === CUSTOM_TIME_SLOT;
      const read = option.timeSlotPrices.find((other) => other.idTimeSlot === idTimeSlot);
      const isOn = isCustom ? option.isCustomTimeSlotEnabled : read?.isEnabled;
      const price = (isCustom ? option.customTimeSlotPrice : read?.price) ?? servicePrice;
      return isOn
        ? { idTimeSlot, durationMinutes, price, maxQuantity: option.maxBookingPerTimeSlotQuantity }
        : [];
    })
    .sort((one, other) => one.durationMinutes - other.durationMinutes);
}

/** One after the other, as the fixed time slots want. */
function startTimesOf(
  { hasFixedTimeSlots, startTime, endTime }: ServiceAvailabilityOption,
  durationMinutes: number,
): string[] | null {
  if (!hasFixedTimeSlots || !startTime) {
    return null;
  }
  const quantity = Math.floor(
    (minutesOf(endTime ?? '23:59') - minutesOf(startTime)) / durationMinutes,
  );
  return Array.from(
    { length: quantity },
    (_, index) => `${timeAfter(startTime, index * durationMinutes)}:00`,
  );
}

function withSeconds(time: string | null): string | null {
  return time && `${time}:00`;
}

export interface ServiceToBook {
  kind: ReservationServiceKind;
  serviceName: string | null;
  price: number | null;
  variants: readonly ServiceVariant[];
  bookingOptions: readonly ServiceBookingOption[];
  timeSlots: readonly TimeSlotToBook[];
}

/** A service of any kind as a booking has it, in the language given; `null` when it is gone. */
export function serviceToBook(idService: string | null, language: string): ServiceToBook | null {
  const bar = BAR_SERVICES.find(({ idBarService }) => idBarService === idService);
  if (bar) {
    const { variants, bookingOptions } = detailsOf(bar);
    return {
      kind: ReservationServiceKind.Bar,
      serviceName: shownName(BAR_SERVICE_TABLE, bar, language),
      price: bar.price,
      variants,
      bookingOptions,
      timeSlots: [],
    };
  }
  const hourly = HOURLY_SERVICES.find(({ idHourlyService }) => idHourlyService === idService);
  if (hourly) {
    const details = hourlyDetailsOf(hourly);
    return {
      kind: ReservationServiceKind.Hourly,
      serviceName: shownName(HOURLY_SERVICE_TABLE, hourly, language),
      price: details.price,
      variants: [],
      bookingOptions: details.bookingOptions,
      timeSlots: availabilitiesOf(details).flatMap((option) =>
        timeSlotsToBook(option, details.price),
      ),
    };
  }
  const standard = STANDARD_SERVICES.find(
    ({ idStandardService }) => idStandardService === idService,
  );
  return standard
    ? {
        kind: ReservationServiceKind.Normal,
        serviceName: shownName(STANDARD_SERVICE_TABLE, standard, language),
        price: standard.price,
        variants: [],
        bookingOptions: standardDetailsOf(standard).bookingOptions,
        timeSlots: [],
      }
    : null;
}

/**
 * `POST /api/catalog/services/reservation-bar-service-list` (`{ date }`), requested: every bar service of
 * the property by name, for the page of a booking; 401 without a valid access token.
 */
export const reservationBarServiceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = BAR_SERVICES.filter(({ propertyId }) => propertyId === DEMO_PROPERTY.id)
    .map((row) => reservationBarServiceOf(row, languageOf(request)))
    .sort((one, other) => naturalOrder(one.serviceName, other.serviceName));
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(400));
};

/**
 * `POST /api/catalog/services/reservation-standard-service-list` (`{ date }`), requested: every service
 * neither bar nor hourly of the property by name, for the page of a booking; 401 without a valid access
 * token.
 */
export const reservationStandardServiceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = STANDARD_SERVICES.filter(({ propertyId }) => propertyId === DEMO_PROPERTY.id)
    .map((row) => reservationStandardServiceOf(row, languageOf(request)))
    .sort((one, other) => naturalOrder(one.serviceName, other.serviceName));
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(400));
};

/**
 * `POST /api/catalog/services/reservation-hourly-service-list` (`{ date }`), requested: every hourly
 * service of the property by name, with its hours and prices of the day, for the page of a booking; 401
 * without a valid access token.
 */
export const reservationHourlyServiceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { date } = request.body as { date: string };
  const body = HOURLY_SERVICES.filter(({ propertyId }) => propertyId === DEMO_PROPERTY.id)
    .map((row) => reservationHourlyServiceOf(row, date, languageOf(request)))
    .sort((one, other) => naturalOrder(one.serviceName, other.serviceName));
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(400));
};

type CreateBarServiceBody = Partial<BarServiceAddItemRequest>;

/**
 * `POST /api/catalog/services/create-bar-service` with `BarServiceAddItemRequest`: the new bar service goes
 * into the list, with the name in the language of `Accept-Language`. 201 with its id alone; 401
 * without a valid access token; 400 with one error per wrong field (see `barServiceErrors`); 422 and
 * 404 of its references (`referenceProblem`).
 */
export const createBarServiceMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as CreateBarServiceBody;
  const property = DEMO_PROPERTY;
  const language = request.headers.get('Accept-Language') ?? 'it';
  const errors = barServiceErrors(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const missing = referenceProblem(request, body);
  if (missing) {
    return missing;
  }
  const idBarService = crypto.randomUUID();
  BAR_SERVICE_DETAILS.set(
    idBarService,
    structuredClone(onlyFieldsOf(BarServiceAddItemRequest, body as BarServiceAddItemRequest)),
  );
  BAR_SERVICES.push({
    propertyId: property.id,
    idBarService,
    serviceName: nameToSave(body.translations ?? [], language),
    category: body.category ?? null,
    price: body.price ?? null,
  });
  return of(new HttpResponse({ status: 201, url: request.url, body: idBarService })).pipe(
    delay(600),
  );
};

/**
 * `POST /api/catalog/services/{id}/image` with the image in the multipart field `file`: it replaces
 * the icon or the image of the service. 200 with the service, here without data: the frontend does
 * not read it; 422 `catalog.invalid_image` as for the photos of the property; 404
 * `service.not_found` for an unknown id; 401 without a valid access token.
 */
export const uploadServiceImageMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  withImage(request, (image) => {
    const idService = decodeURIComponent(request.url.split('/').at(-2) ?? '');
    const barRow = BAR_SERVICES.find((item) => item.idBarService === idService);
    const standardRow = STANDARD_SERVICES.find((item) => item.idStandardService === idService);
    const hourlyRow = HOURLY_SERVICES.find((item) => item.idHourlyService === idService);
    if (barRow) {
      BAR_SERVICE_DETAILS.set(idService, { ...structuredClone(detailsOf(barRow)), icon: null });
    } else if (standardRow) {
      STANDARD_SERVICE_DETAILS.set(idService, {
        ...structuredClone(standardDetailsOf(standardRow)),
        icon: null,
      });
    } else if (hourlyRow) {
      HOURLY_SERVICE_DETAILS.set(idService, {
        ...structuredClone(hourlyDetailsOf(hourlyRow)),
        icon: null,
      });
    } else {
      return problem(request, 404, ApiErrorCode.ServiceNotFound);
    }
    SERVICE_IMAGES.set(idService, URL.createObjectURL(image));
    return of(new HttpResponse({ status: 200, url: request.url, body: {} })).pipe(delay(600));
  });

/**
 * `DELETE /api/catalog/services/{id}/image`: the service has no image any more. 200 with the
 * service, here without data; 404 `service.not_found` for an unknown id; 401 without a valid access
 * token.
 */
export const deleteServiceImageMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const idService = decodeURIComponent(request.url.split('/').at(-2) ?? '');
  if (
    !BAR_SERVICES.some((item) => item.idBarService === idService) &&
    !STANDARD_SERVICES.some((item) => item.idStandardService === idService) &&
    !HOURLY_SERVICES.some((item) => item.idHourlyService === idService)
  ) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  SERVICE_IMAGES.delete(idService);
  return of(new HttpResponse({ status: 200, url: request.url, body: {} })).pipe(delay(600));
};

function barServiceErrors(body: CreateBarServiceBody): MockFieldError[] {
  return [
    ...generalErrors(body),
    ...iconErrors(body.icon, Object.values(BarServiceIcon)),
    ...barPriceErrors(body),
    ...bookingOptionErrors(body.bookingOptions),
  ];
}

/** As `servicePriceErrors`, with name and price of every variant always filled. */
function barPriceErrors(body: CreateBarServiceBody): MockFieldError[] {
  const variants = body.variants ?? [];
  return [
    ...servicePriceErrors(body),
    ...(variants.length > MAX_VARIANT_QUANTITY
      ? [{ field: 'variants', code: ApiErrorCode.ValidationInvalid }]
      : []),
    ...variants.flatMap(({ variantName, price }, index): MockFieldError[] => [
      ...variantNameErrors(`variants[${index}].variantName`, variantName),
      ...requiredPriceErrors(`variants[${index}].price`, price),
    ]),
  ];
}

/** The price always filled, prices up to the limit; one wrong price of a period for all. */
function servicePriceErrors(body: {
  price?: number | null;
  vatRate?: number | null;
  periodPrices?: ServicePeriodPrice[];
  idSectors?: string[];
}): MockFieldError[] {
  const errors = [...requiredPriceErrors('price', body.price), ...sectorErrors(body.idSectors)];
  if (body.vatRate != null && (body.vatRate <= 0 || body.vatRate >= 100)) {
    errors.push({ field: 'vatRate', code: ApiErrorCode.ValidationInvalid });
  }
  const idPeriods = (body.periodPrices ?? []).map(({ idPeriod }) => idPeriod);
  if (
    body.periodPrices?.some(({ price }) => price !== null && !isServicePrice(price)) ||
    new Set(idPeriods).size !== idPeriods.length
  ) {
    errors.push({ field: 'periodPrices', code: ApiErrorCode.ValidationInvalid });
  }
  return errors;
}

function requiredPriceErrors(field: string, price: number | null | undefined): MockFieldError[] {
  if (price == null) {
    return [{ field, code: ApiErrorCode.ValidationRequired }];
  }
  return isServicePrice(price)
    ? []
    : [
        {
          field,
          code: ApiErrorCode.ValidationOutOfRange,
          args: { from: 0, to: MAX_SERVICE_PRICE },
        },
      ];
}

/** As Catalog (`ServiceSaleItemVariant.NameMaxLength`): Booking takes 100, the frontend's limit. */
const MAX_CATALOG_VARIANT_NAME_LENGTH = 120;

function variantNameErrors(field: string, name: string | null): MockFieldError[] {
  if (!name?.trim()) {
    return [{ field, code: ApiErrorCode.ValidationRequired }];
  }
  return name.trim().length > MAX_CATALOG_VARIANT_NAME_LENGTH
    ? [
        {
          field,
          code: ApiErrorCode.ValidationMaxLength,
          args: { max: MAX_CATALOG_VARIANT_NAME_LENGTH },
        },
      ]
    : [];
}

function isServicePrice(price: number): boolean {
  return typeof price === 'number' && price >= 0 && price <= MAX_SERVICE_PRICE;
}

/**
 * The VAT, the periods and the sectors of the body, in the order of the backend: 422
 * `catalog.vat_rate_not_allowed`, 422 `pricing.period_not_found`, 404 `catalog.sector_not_found`.
 */
function referenceProblem(
  request: HttpRequest<unknown>,
  body: { vatRate?: number | null; periodPrices?: ServicePeriodPrice[]; idSectors?: string[] },
  saved: readonly ServicePeriodPrice[] = [],
): Observable<never> | null {
  return (
    vatRateNotAllowed(request, body.vatRate) ??
    missingPeriod(
      request,
      (body.periodPrices ?? []).map(({ idPeriod }) => idPeriod),
      saved.map(({ idPeriod }) => idPeriod),
    ) ??
    missingSector(request, body.idSectors)
  );
}

/** The texts, and the category among the values of its enum (see `translationErrors`). */
function generalErrors(body: CreateBarServiceBody): MockFieldError[] {
  return [
    ...translationErrors(body),
    ...(body.category != null && !Object.values(BarServiceCategory).includes(body.category)
      ? [{ field: 'category', code: ApiErrorCode.ValidationInvalid }]
      : []),
  ];
}

type UpdateBarServiceBody = CreateBarServiceBody & { idBarService?: unknown };

/**
 * The common part of the three updates of the edit panel: 401 without a valid access token; 400 with
 * one error per wrong field; 404 `service.not_found` for an `idBarService` that is not one of
 * its bar services; 400 for what depends on
 * the saved service (`savedErrorsOf`); 409 `resource.version_conflict` when `If-Match` is not the
 * version of the data of the tab (`dataOf`); 422 and 404 of its references (`referenceProblem`);
 * otherwise `apply` changes the data of its tab and the answer is 204 without a body, with their new
 * version in its `ETag`.
 */
function updateBarService(
  request: HttpRequest<unknown>,
  dataOf: (row: BarServiceRow) => unknown,
  errorsOf: (body: UpdateBarServiceBody) => MockFieldError[],
  apply: (
    details: BarServiceAddItemRequest,
    body: UpdateBarServiceBody,
    row: BarServiceRow,
  ) => void,
  savedErrorsOf: (
    body: UpdateBarServiceBody,
    details: BarServiceAddItemRequest,
  ) => MockFieldError[] = () => [],
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as UpdateBarServiceBody;
  const property = DEMO_PROPERTY;
  const errors = errorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const row = BAR_SERVICES.find(
    (item) => item.idBarService === body.idBarService && item.propertyId === property.id,
  );
  if (!row?.idBarService) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const savedErrors = savedErrorsOf(body, detailsOf(row));
  if (savedErrors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors: savedErrors });
  }
  const conflict = versionConflict(request, dataOf(row));
  if (conflict) {
    return conflict;
  }
  const missing = referenceProblem(request, body, detailsOf(row).periodPrices);
  if (missing) {
    return missing;
  }
  const details = structuredClone(detailsOf(row));
  apply(details, structuredClone(body), row);
  BAR_SERVICE_DETAILS.set(row.idBarService, details);
  return savedWithVersion(request, dataOf(row));
}

/**
 * `POST /api/catalog/services/update-bar-service-general` with `BarServiceUpdateGeneralRequest`: names,
 * descriptions, category, icon and Metti in evidenza; the list shows the new name (language of
 * `Accept-Language`) and category. Errors as the creation (see `generalErrors`).
 */
export const updateBarServiceGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  const language = request.headers.get('Accept-Language') ?? 'it';
  return updateBarService(
    request,
    barGeneralInfoOf,
    generalErrors,
    (details, body, row) => {
      details.defaultLanguage = body.defaultLanguage ?? null;
      details.translations = body.translations ?? [];
      details.category = body.category ?? null;
      details.icon = body.icon ?? null;
      details.isHighlighted = body.isHighlighted === true;
      row.serviceName = nameToSave(details.translations, language) ?? row.serviceName;
      row.category = details.category;
      if (details.icon !== null) {
        SERVICE_IMAGES.delete(row.idBarService ?? '');
      }
    },
    (body, details) => iconErrors(body.icon, Object.values(BarServiceIcon), details.icon),
  );
};

/**
 * `POST /api/catalog/services/update-bar-service-prices` with `BarServiceUpdatePricesRequest`: the Prezzi
 * tab; the list shows the new price. Errors as the creation (see `barPriceErrors`).
 */
export const updateBarServicePricesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateBarService(request, barPricesOf, barPriceErrors, (details, body, row) => {
    details.price = body.price ?? null;
    details.vatRate = body.vatRate ?? null;
    details.variants = body.variants ?? [];
    details.isPeriodPricingEnabled = body.isPeriodPricingEnabled === true;
    details.periodPrices = body.periodPrices ?? [];
    details.idSectors = body.idSectors ?? [];
    details.isOnlinePurchaseEnabled = body.isOnlinePurchaseEnabled === true;
    row.price = details.price;
  });

/**
 * `POST /api/catalog/services/update-bar-service-booking` with `BarServiceUpdateBookingRequest`: the booking
 * options of the Prenotazioni tab, all of them.
 */
export const updateBarServiceBookingMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateBarService(
    request,
    barBookingOptionsOf,
    (body) => bookingOptionErrors(body.bookingOptions),
    (details, body) => {
      details.bookingOptions = body.bookingOptions ?? [];
    },
  );

/** `POST /api/catalog/services/delete-bar-service-item` with `{ idBarServices }` (see `deleteServicesAnswer`). */
export const deleteBarServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  deleteServicesAnswer(request, BAR_SERVICE_TABLE, 'idBarServices');

/** `POST /api/catalog/services/duplicate-bar-service-item` with `{ idBarServices }` (see `duplicateServicesAnswer`). */
export const duplicateBarServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  duplicateServicesAnswer(request, BAR_SERVICE_TABLE, 'idBarServices');

type StandardServiceRow = StandardServiceItem & { propertyId: number };

const STANDARD_SERVICES: StandardServiceRow[] = (
  [
    ['01', 'Doccia calda', 3],
    ['02', 'Cassetta di Sicurezza', 3],
    ['03', 'Parcheggio', 3],
    ['04', 'Ingresso piscina', 10],
  ] as const
).map(([suffix, serviceName, price]) => ({
  propertyId: 1,
  idStandardService: `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d${suffix}`,
  serviceName,
  price,
}));

/** Of "Cassetta di Sicurezza": it cannot be duplicated, and is refused when it is saved. */
const VAT_RATE_NO_LONGER_ALLOWED = 20;
const STANDARD_SERVICE_SORT_FIELDS = ['serviceName', 'price'] as const;

/** `POST /api/catalog/services/standard-service-list`: one page of the services (neither bar nor hourly) (see `serviceListAnswer`). */
export const standardServiceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  serviceListAnswer(
    request,
    STANDARD_SERVICE_TABLE,
    StandardServiceItem,
    STANDARD_SERVICE_SORT_FIELDS,
  );

/**
 * The data of the add panel of a service, by id: those created with the panel and Doccia calda; the
 * other example rows get theirs from the list (see `standardDetailsOf`).
 */
const STANDARD_SERVICE_DETAILS = new Map<string, StandardServiceAddItemRequest>([
  [
    '9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01',
    Object.assign(new StandardServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: 'Doccia calda',
          description: 'Acqua calda nelle docce dello stabilimento.',
        },
        {
          language: Language.En,
          serviceName: 'Hot shower',
          description: 'Hot water in the showers of the beach club.',
        },
      ],
      icon: StandardServiceIcon.Shower,
      isHighlighted: true,
      price: 3,
      vatRate: 22,
      isPeriodPricingEnabled: true,
      periodPrices: [{ idPeriod: 1, price: 2.5 }],
      isOnlinePurchaseEnabled: true,
      bookingOptions: [
        {
          dateFrom: '2026-06-15T00:00:00.000Z',
          dateTo: '2026-09-15T00:00:00.000Z',
          managementStartTime: '09:00',
          managementEndTime: '19:00',
          onlineStartTime: '09:00',
          onlineEndTime: '18:00',
          maxBookingPerHourQuantity: 6,
          maxBookingPerDayQuantity: 50,
          weekdays: [],
          maxPerSlot: null,
          intervalMinutes: 15,
          minItemPerBookingQuantity: 1,
          maxItemPerBookingQuantity: 2,
        },
      ],
    }),
  ],
]);

function standardDetailsOf(row: StandardServiceRow): StandardServiceAddItemRequest {
  return (
    STANDARD_SERVICE_DETAILS.get(row.idStandardService ?? '') ??
    Object.assign(new StandardServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: row.serviceName,
          description: 'Servizio offerto dallo stabilimento.',
        },
      ],
      price: row.price,
      vatRate: row.idStandardService?.endsWith('02') ? VAT_RATE_NO_LONGER_ALLOWED : 22,
    })
  );
}

const STANDARD_SERVICE_TABLE = {
  rows: STANDARD_SERVICES,
  idField: 'idStandardService' as const,
  details: STANDARD_SERVICE_DETAILS,
  detailsOf: standardDetailsOf,
  notFoundCode: ApiErrorCode.ServiceNotFound,
  copyMore: copyImage,
  deleteMore: leaveAutomaticPrices,
  copyError: ({ vatRate, idSectors, periodPrices }: StandardServiceAddItemRequest) =>
    copyError([vatRate], idSectors, idPeriodsOf(periodPrices)),
};

/** The service of the `idStandardService` of the query string, if it exists. */
function requestedStandardService(request: HttpRequest<unknown>): StandardServiceRow | undefined {
  const idStandardService = request.params.get('idStandardService');
  return STANDARD_SERVICES.find((row) => row.idStandardService === idStandardService);
}

/**
 * `GET /api/catalog/services/get-standard-service-general-info?idStandardService=…`: the Info Generali tab
 * of the edit panel. 200 with `StandardServiceSelectedGeneralInfo` and the version of the tab, only
 * the languages written and the uploaded image, which the version does not cover; 401 without a valid access token; 404 `service.not_found` for an unknown
 * id.
 */
export const standardServiceGeneralInfoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedStandardService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const imageUrl = SERVICE_IMAGES.get(row.idStandardService ?? '');
  return versionedAnswer(request, standardGeneralInfoOf(row), {
    imageUrl: imageUrl ? completeLink(imageUrl) : null,
  });
};

/**
 * What `GET /api/catalog/services/get-standard-service-general-info` answers besides the version and
 * the image: the version covers it.
 */
function standardGeneralInfoOf(
  row: StandardServiceRow,
): Omit<StandardServiceSelectedGeneralInfo, 'imageUrl' | 'version'> {
  const details = standardDetailsOf(row);
  return {
    idStandardService: row.idStandardService,
    defaultLanguage: details.defaultLanguage ?? Language.It,
    translations: details.translations.filter(
      ({ serviceName, description }) => serviceName || description,
    ),
    icon: details.icon,
    isHighlighted: details.isHighlighted,
  };
}

/**
 * `GET /api/catalog/services/get-standard-service-prices?idStandardService=…`: the Prezzi tab of the edit
 * panel. 200 with `StandardServiceSelectedPrices` and the version of the tab, a price only for the
 * periods that have one; 401 without a valid access token; 404 `service.not_found` for an unknown
 * id.
 */
export const standardServicePricesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedStandardService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  return versionedAnswer(request, standardPricesOf(row));
};

/**
 * What `GET /api/catalog/services/get-standard-service-prices` answers besides the version: the version
 * covers it.
 */
function standardPricesOf(row: StandardServiceRow): Omit<StandardServiceSelectedPrices, 'version'> {
  const details = standardDetailsOf(row);
  return {
    price: details.price,
    vatRate: details.vatRate,
    isPeriodPricingEnabled: details.isPeriodPricingEnabled,
    periodPrices: details.periodPrices.filter(
      ({ idPeriod, price }) => price !== null && isPeriodOfSeason(idPeriod),
    ),
    idSectors: details.idSectors,
    isOnlinePurchaseEnabled: details.isOnlinePurchaseEnabled,
  };
}

/**
 * `GET /api/catalog/services/get-standard-service-booking-options?idStandardService=…`: the Prenotazioni tab
 * of the edit panel, `{ bookingOptions, version }`: the booking options (an empty array when there
 * are none) and the version of the tab. 401 without a valid access token; 404 `service.not_found`
 * for an unknown id.
 */
export const standardServiceBookingOptionsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedStandardService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  return versionedAnswer(request, standardBookingOptionsOf(row));
};

/**
 * What `GET /api/catalog/services/get-standard-service-booking-options` answers besides the version: the
 * version covers it.
 */
function standardBookingOptionsOf(
  row: StandardServiceRow,
): Omit<StandardServiceSelectedBookingOptions, 'version'> {
  return { bookingOptions: standardDetailsOf(row).bookingOptions };
}

type CreateStandardServiceBody = Partial<StandardServiceAddItemRequest>;

/**
 * `POST /api/catalog/services/create-standard-service` with `StandardServiceAddItemRequest`: the new service
 * goes into the list. 201 with its id alone; 401 without a valid access token; 400 with one error per
 * wrong field (see `translationErrors` and `servicePriceErrors`); 422 and 404 of its references
 * (`referenceProblem`).
 */
export const createStandardServiceMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as CreateStandardServiceBody;
  const property = DEMO_PROPERTY;
  const language = request.headers.get('Accept-Language') ?? 'it';
  const errors = [
    ...translationErrors(body),
    ...iconErrors(body.icon, Object.values(StandardServiceIcon)),
    ...servicePriceErrors(body),
    ...bookingOptionErrors(body.bookingOptions),
  ];
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const missing = referenceProblem(request, body);
  if (missing) {
    return missing;
  }
  const idStandardService = crypto.randomUUID();
  STANDARD_SERVICE_DETAILS.set(
    idStandardService,
    structuredClone(
      onlyFieldsOf(StandardServiceAddItemRequest, body as StandardServiceAddItemRequest),
    ),
  );
  STANDARD_SERVICES.push({
    propertyId: property.id,
    idStandardService,
    serviceName: nameToSave(body.translations ?? [], language),
    price: body.price ?? null,
  });
  return of(new HttpResponse({ status: 201, url: request.url, body: idStandardService })).pipe(
    delay(600),
  );
};

type UpdateStandardServiceBody = CreateStandardServiceBody & { idStandardService?: unknown };

/**
 * The common part of the three updates of the edit panel: 401 without a valid access token; 400 with
 * one error per wrong field; 404 `service.not_found` for an `idStandardService` that is not one of
 * its services; 400 for what depends on
 * the saved service (`savedErrorsOf`); 409 `resource.version_conflict` when `If-Match` is not the
 * version of the data of the tab (`dataOf`); 422 and 404 of its references (`referenceProblem`);
 * otherwise `apply` changes the data of its tab and the answer is 204 without a body, with their new
 * version in its `ETag`.
 */
function updateStandardService(
  request: HttpRequest<unknown>,
  dataOf: (row: StandardServiceRow) => unknown,
  errorsOf: (body: UpdateStandardServiceBody) => MockFieldError[],
  apply: (
    details: StandardServiceAddItemRequest,
    body: UpdateStandardServiceBody,
    row: StandardServiceRow,
  ) => void,
  savedErrorsOf: (
    body: UpdateStandardServiceBody,
    details: StandardServiceAddItemRequest,
  ) => MockFieldError[] = () => [],
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as UpdateStandardServiceBody;
  const property = DEMO_PROPERTY;
  const errors = errorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const row = STANDARD_SERVICES.find(
    (item) => item.idStandardService === body.idStandardService && item.propertyId === property.id,
  );
  if (!row?.idStandardService) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const savedErrors = savedErrorsOf(body, standardDetailsOf(row));
  if (savedErrors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors: savedErrors });
  }
  const conflict = versionConflict(request, dataOf(row));
  if (conflict) {
    return conflict;
  }
  const missing = referenceProblem(request, body, standardDetailsOf(row).periodPrices);
  if (missing) {
    return missing;
  }
  const details = structuredClone(standardDetailsOf(row));
  apply(details, structuredClone(body), row);
  STANDARD_SERVICE_DETAILS.set(row.idStandardService, details);
  return savedWithVersion(request, dataOf(row));
}

/**
 * `POST /api/catalog/services/update-standard-service-general` with `StandardServiceUpdateGeneralRequest`:
 * names, descriptions, icon and Metti in evidenza; the list shows the new name (language of
 * `Accept-Language`). Errors as the creation (see `standardGeneralErrors`).
 */
export const updateStandardServiceGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  const language = request.headers.get('Accept-Language') ?? 'it';
  return updateStandardService(
    request,
    standardGeneralInfoOf,
    translationErrors,
    (details, body, row) => {
      details.defaultLanguage = body.defaultLanguage ?? null;
      details.translations = body.translations ?? [];
      details.icon = body.icon ?? null;
      details.isHighlighted = body.isHighlighted === true;
      row.serviceName = nameToSave(details.translations, language) ?? row.serviceName;
      if (details.icon !== null) {
        SERVICE_IMAGES.delete(row.idStandardService ?? '');
      }
    },
    (body, details) => iconErrors(body.icon, Object.values(StandardServiceIcon), details.icon),
  );
};

/**
 * `POST /api/catalog/services/update-standard-service-prices` with `StandardServiceUpdatePricesRequest`: the
 * Prezzi tab; the list shows the new price. Errors as the creation (see `servicePriceErrors`).
 */
export const updateStandardServicePricesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateStandardService(request, standardPricesOf, servicePriceErrors, (details, body, row) => {
    details.price = body.price ?? null;
    details.vatRate = body.vatRate ?? null;
    details.isPeriodPricingEnabled = body.isPeriodPricingEnabled === true;
    details.periodPrices = body.periodPrices ?? [];
    details.idSectors = body.idSectors ?? [];
    details.isOnlinePurchaseEnabled = body.isOnlinePurchaseEnabled === true;
    row.price = details.price;
  });

/**
 * `POST /api/catalog/services/update-standard-service-booking` with `StandardServiceUpdateBookingRequest`:
 * the booking options of the Prenotazioni tab, all of them.
 */
export const updateStandardServiceBookingMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateStandardService(
    request,
    standardBookingOptionsOf,
    (body) => bookingOptionErrors(body.bookingOptions),
    (details, body) => {
      details.bookingOptions = body.bookingOptions ?? [];
    },
  );

type HourlyServiceRow = HourlyServiceItem & { propertyId: number };

/** As `ContentRules.MaxHourlyOptions` and `SaveServiceRequestValidator`. */
const MAX_AVAILABILITY_QUANTITY = 20;
const MAX_PERIOD_QUANTITY = 50;
const TIME_SLOTS: readonly (string | null)[] = Object.values(ServiceTimeSlot);
/** The durations of the backend that the frontend does not show. */
const OTHER_TIME_SLOTS: readonly (string | null)[] = ['four_hours', 'five_hours', 'six_hours'];
/** The minutes of every duration, as `PanelRules.Durations` of the backend. */
const TIME_SLOT_MINUTES: Readonly<Record<string, number>> = {
  [ServiceTimeSlot.TenMinutes]: 10,
  [ServiceTimeSlot.FifteenMinutes]: 15,
  [ServiceTimeSlot.ThirtyMinutes]: 30,
  [ServiceTimeSlot.FortyFiveMinutes]: 45,
  [ServiceTimeSlot.OneHour]: 60,
  [ServiceTimeSlot.OneHourThirtyMinutes]: 90,
  [ServiceTimeSlot.TwoHours]: 120,
  [ServiceTimeSlot.ThreeHours]: 180,
  four_hours: 240,
  five_hours: 300,
  six_hours: 360,
};
/** The `timeSlot` of `service.time_slot_in_use` for the custom time slot. */
const CUSTOM_TIME_SLOT = 'custom';
/** The time slots with bookings from today on, by id: how many. They cannot be taken away. */
const BOOKED_TIME_SLOTS = new Map<string, number>();

function isOtherTimeSlot(timeSlot: string | null): boolean {
  return OTHER_TIME_SLOTS.includes(timeSlot);
}

const HOURLY_SERVICES: HourlyServiceRow[] = (
  [
    ['01', 'Sup'],
    ['02', 'Pedalò'],
    ['03', 'Piscina'],
    ['04', 'Idromassaggio'],
  ] as const
).map(([suffix, serviceName]) => ({
  propertyId: 1,
  idHourlyService: `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a${suffix}`,
  serviceName,
}));

const HOURLY_SERVICE_SORT_FIELDS = ['serviceName'] as const;

/** `POST /api/catalog/services/hourly-service-list`: one page of the hourly services (see `serviceListAnswer`). */
export const hourlyServiceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  serviceListAnswer(request, HOURLY_SERVICE_TABLE, HourlyServiceItem, HOURLY_SERVICE_SORT_FIELDS);

/**
 * An availability of the examples: every day from 9 to 19, four time slots and a custom one, saved
 * with their ids. With `bookings`, its hour has that many from today on.
 */
function exampleAvailability(bookings = 0): ServiceAvailabilityOption {
  const prices: Readonly<Record<string, number | undefined>> = {
    [ServiceTimeSlot.TenMinutes]: 3,
    [ServiceTimeSlot.ThirtyMinutes]: 8,
    [ServiceTimeSlot.OneHour]: 15,
    [ServiceTimeSlot.TwoHours]: 25,
  };
  const option = Object.assign(new ServiceAvailabilityOption(), {
    startTime: '09:00',
    endTime: '19:00',
    daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
    isCustomTimeSlotEnabled: true,
    customTimeSlotMinuteQuantity: 20,
    customTimeSlotPrice: 6,
    vatRate: 22,
    maxBookingPerTimeSlotQuantity: 4,
    idCustomTimeSlot: crypto.randomUUID(),
  });
  option.timeSlotPrices = option.timeSlotPrices.map((timeSlotPrice) => {
    const price = timeSlotPrice.timeSlot ? prices[timeSlotPrice.timeSlot] : undefined;
    return price === undefined
      ? timeSlotPrice
      : { ...timeSlotPrice, isEnabled: true, price, idTimeSlot: crypto.randomUUID() };
  });
  const idOneHour = option.timeSlotPrices.find(
    ({ timeSlot }) => timeSlot === ServiceTimeSlot.OneHour,
  )?.idTimeSlot;
  if (bookings && idOneHour) {
    BOOKED_TIME_SLOTS.set(idOneHour, bookings);
  }
  return option;
}

/** A time slot saved (with its id), the custom one too while it has its minutes. */
interface SavedTimeSlot {
  idTimeSlot: string;
  timeSlot: string;
  durationMinutes: number;
}

function timeSlotsOf(option: ServiceAvailabilityOption): SavedTimeSlot[] {
  const slots = option.timeSlotPrices.flatMap(({ idTimeSlot, timeSlot }) =>
    idTimeSlot && timeSlot
      ? [{ idTimeSlot, timeSlot, durationMinutes: TIME_SLOT_MINUTES[timeSlot] ?? 0 }]
      : [],
  );
  const minutes = option.customTimeSlotMinuteQuantity;
  return option.idCustomTimeSlot && minutes !== null
    ? [
        ...slots,
        {
          idTimeSlot: option.idCustomTimeSlot,
          timeSlot: CUSTOM_TIME_SLOT,
          durationMinutes: minutes,
        },
      ]
    : slots;
}

/**
 * The availability as the backend saves it: a time slot keeps its id when it is one of `saved`;
 * otherwise one on or with a price gets a new one, and the custom one with its minutes.
 */
function withTimeSlotIds(
  option: ServiceAvailabilityOption,
  saved: ReadonlySet<string>,
): ServiceAvailabilityOption {
  const idOf = (id: string | null, isUsed: boolean): string | null =>
    id && saved.has(id) ? id : isUsed ? crypto.randomUUID() : null;
  return {
    ...option,
    timeSlotPrices: option.timeSlotPrices.map((timeSlotPrice) => ({
      ...timeSlotPrice,
      idTimeSlot: idOf(
        timeSlotPrice.idTimeSlot,
        timeSlotPrice.isEnabled || timeSlotPrice.price !== null,
      ),
    })),
    idCustomTimeSlot:
      option.customTimeSlotMinuteQuantity === null ? null : idOf(option.idCustomTimeSlot, true),
  };
}

/** Every availability of the service (see `withTimeSlotIds`). */
function withAllTimeSlotIds(
  values: CreateHourlyServiceBody,
  saved: ReadonlySet<string>,
): CreateHourlyServiceBody {
  const options = (list: readonly ServiceAvailabilityOption[] | undefined) =>
    (list ?? []).map((option) => withTimeSlotIds(option, saved));
  return {
    ...values,
    availabilityOptions: options(values.availabilityOptions),
    periodAvailabilities: (values.periodAvailabilities ?? []).map((period) => ({
      ...period,
      availabilityOptions: options(period.availabilityOptions),
    })),
    bookingOptions: (values.bookingOptions ?? []).map((bookingOption) => ({
      ...bookingOption,
      availabilityOptions: options(bookingOption.availabilityOptions),
    })),
  };
}

/** The ids of every time slot saved of the service. */
function savedTimeSlotIds(details: HourlyServiceAddItemRequest): Set<string> {
  return new Set(
    [
      ...details.availabilityOptions,
      ...details.periodAvailabilities.flatMap((period) => period.availabilityOptions),
      ...details.bookingOptions.flatMap((bookingOption) => bookingOption.availabilityOptions),
    ]
      .flatMap(timeSlotsOf)
      .map(({ idTimeSlot }) => idTimeSlot),
  );
}

/**
 * 409 `service.time_slot_in_use` for the first time slot of `saved` that has bookings from today on
 * and that `sent` leaves out: turning it off is allowed.
 */
function timeSlotInUse(
  request: HttpRequest<unknown>,
  saved: readonly ServiceAvailabilityOption[],
  sent: readonly ServiceAvailabilityOption[],
): Observable<never> | null {
  const kept = new Set(sent.flatMap(timeSlotsOf).map(({ idTimeSlot }) => idTimeSlot));
  for (const { idTimeSlot, timeSlot, durationMinutes } of saved.flatMap(timeSlotsOf)) {
    const bookings = BOOKED_TIME_SLOTS.get(idTimeSlot);
    if (bookings && !kept.has(idTimeSlot)) {
      return problem(request, 409, ApiErrorCode.ServiceTimeSlotInUse, {
        args: { timeSlot, durationMinutes, idTimeSlot, bookings },
      });
    }
  }
  return null;
}

/** The availabilities of the Prezzi tab in force: of the periods or of the whole season. */
function priceAvailabilitiesOf(values: CreateHourlyServiceBody): ServiceAvailabilityOption[] {
  return values.isPeriodPricingEnabled
    ? (values.periodAvailabilities ?? []).flatMap((period) => period.availabilityOptions)
    : (values.availabilityOptions ?? []);
}

/**
 * The data of the add panel of an hourly service, by id: those created with the panel, Sup and Pedalò;
 * the other example rows get theirs at the first read (see `hourlyDetailsOf`).
 */
const HOURLY_SERVICE_DETAILS = new Map<string, HourlyServiceAddItemRequest>([
  [
    '4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01',
    Object.assign(new HourlyServiceAddItemRequest(), {
      defaultLanguage: Language.En,
      translations: [
        {
          language: Language.It,
          serviceName: 'Sup',
          description: 'Tavola da stand up paddle con pagaia, a noleggio a ore.',
        },
        {
          language: Language.En,
          serviceName: 'Sup',
          description: 'Stand up paddle board with paddle, rented by the hour.',
        },
      ],
      icon: StandardServiceIcon.Surfing,
      price: 15,
      vatRate: 22,
      isPeriodPricingEnabled: true,
      periodAvailabilities: [
        {
          idPeriod: 0,
          availabilityOptions: [exampleAvailability(3)],
        },
      ],
      idSectors: ['5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01'],
      isOnlinePurchaseEnabled: true,
      bookingOptions: [
        Object.assign(new HourlyServiceBookingOption(), {
          dateFrom: '2026-06-01T00:00:00.000Z',
          dateTo: '2026-09-15T00:00:00.000Z',
          availabilityOptions: [exampleAvailability(2)],
        }),
      ],
    }),
  ],
  [
    '4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a02',
    Object.assign(new HourlyServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: 'Pedalò',
          description: 'Per quattro persone, con lo scivolo.',
        },
        {
          language: Language.En,
          serviceName: 'Pedal boat',
          description: 'For four people, with a slide.',
        },
      ],
      icon: StandardServiceIcon.Sailing,
      price: 15,
      vatRate: 22,
      availabilityOptions: [{ ...exampleAvailability(), hasFixedTimeSlots: true }],
    }),
  ],
]);

/**
 * The services of the property with prices (bar and standard) or availabilities (hourly) for the
 * period `key` of the current season, each name once: what the backend checks before deleting a
 * period.
 */
export function servicesUsingPeriod(key: number): string[] {
  const hasPrice = (prices: readonly ServicePeriodPrice[]): boolean =>
    prices.some(({ idPeriod, price }) => idPeriod === key && price !== null);
  const hasOptions = (availabilities: readonly ServicePeriodAvailability[]): boolean =>
    availabilities.some(
      ({ idPeriod, availabilityOptions }) => idPeriod === key && availabilityOptions.length > 0,
    );
  const names = [
    ...BAR_SERVICES.filter((row) => {
      const details = detailsOf(row);
      return details.isPeriodPricingEnabled && hasPrice(details.periodPrices);
    }).map(({ serviceName }) => serviceName),
    ...STANDARD_SERVICES.filter((row) => {
      const details = standardDetailsOf(row);
      return details.isPeriodPricingEnabled && hasPrice(details.periodPrices);
    }).map(({ serviceName }) => serviceName),
    ...HOURLY_SERVICES.filter((row) => {
      const details = hourlyDetailsOf(row);
      return details.isPeriodPricingEnabled && hasOptions(details.periodAvailabilities);
    }).map(({ serviceName }) => serviceName),
  ];
  return [...new Set(names.filter((name): name is string => !!name))];
}

/** How many services (bar, standard and hourly) and automatic prices are limited to a sector. */
export function sectorLimits(idSector: string): { services: number; automaticPrices: number } {
  const limits: { idSectors: string[] }[] = [
    ...BAR_SERVICES.map(detailsOf),
    ...STANDARD_SERVICES.map(standardDetailsOf),
    ...HOURLY_SERVICES.map(hourlyDetailsOf),
  ];
  const countOf = (items: readonly { idSectors: string[] }[]): number =>
    items.filter(({ idSectors }) => idSectors.includes(idSector)).length;
  return {
    services: countOf(limits),
    automaticPrices: countOf(AUTOMATIC_PRICES.map(automaticDetailsOf)),
  };
}

/** Kept from the first read: the ids of the time slots stay the same. */
function hourlyDetailsOf(row: HourlyServiceRow): HourlyServiceAddItemRequest {
  const idHourlyService = row.idHourlyService ?? '';
  const details =
    HOURLY_SERVICE_DETAILS.get(idHourlyService) ??
    Object.assign(new HourlyServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: row.serviceName,
          description: 'Servizio a ore offerto dallo stabilimento.',
        },
      ],
      price: 10,
      vatRate: 22,
      availabilityOptions: [exampleAvailability()],
    });
  HOURLY_SERVICE_DETAILS.set(idHourlyService, details);
  return details;
}

const HOURLY_SERVICE_TABLE = {
  rows: HOURLY_SERVICES,
  idField: 'idHourlyService' as const,
  details: HOURLY_SERVICE_DETAILS,
  detailsOf: hourlyDetailsOf,
  notFoundCode: ApiErrorCode.ServiceNotFound,
  /** The copy has its own time slots, with their own ids. */
  copyMore: (id: string, idCopy: string) => {
    copyImage(id, idCopy);
    const details = HOURLY_SERVICE_DETAILS.get(idCopy);
    if (details) {
      HOURLY_SERVICE_DETAILS.set(idCopy, {
        ...details,
        ...withAllTimeSlotIds(details, new Set()),
      } as HourlyServiceAddItemRequest);
    }
  },
  deleteMore: leaveAutomaticPrices,
  copyError: (details: HourlyServiceAddItemRequest) =>
    copyError(
      [details.vatRate, ...availabilitiesOf(details).map(({ vatRate }) => vatRate)],
      details.idSectors,
      details.periodAvailabilities.map(({ idPeriod }) => idPeriod),
    ),
};

/** The hourly service of the `idHourlyService` of the query string, if it exists. */
function requestedHourlyService(request: HttpRequest<unknown>): HourlyServiceRow | undefined {
  const idHourlyService = request.params.get('idHourlyService');
  return HOURLY_SERVICES.find((row) => row.idHourlyService === idHourlyService);
}

/**
 * `GET /api/catalog/services/get-hourly-service-general-info?idHourlyService=…`: the Info Generali tab of
 * the edit panel. 200 with `HourlyServiceSelectedGeneralInfo` and the version of the tab, only the
 * languages written; 401 without a valid access token; 404 `service.not_found` for an unknown id.
 */
export const hourlyServiceGeneralInfoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedHourlyService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const imageUrl = SERVICE_IMAGES.get(row.idHourlyService ?? '');
  return versionedAnswer(request, hourlyGeneralInfoOf(row), {
    imageUrl: imageUrl ? completeLink(imageUrl) : null,
  });
};

/**
 * What `GET /api/catalog/services/get-hourly-service-general-info` answers besides the version: the version
 * covers it.
 */
function hourlyGeneralInfoOf(
  row: HourlyServiceRow,
): Omit<HourlyServiceSelectedGeneralInfo, 'imageUrl' | 'version'> {
  const details = hourlyDetailsOf(row);
  return {
    idHourlyService: row.idHourlyService,
    defaultLanguage: details.defaultLanguage ?? Language.It,
    translations: details.translations.filter(
      ({ serviceName, description }) => serviceName || description,
    ),
    icon: details.icon,
    isHighlighted: details.isHighlighted,
  };
}

/**
 * `GET /api/catalog/services/get-hourly-service-prices?idHourlyService=…`: the Prezzi tab of the edit panel.
 * 200 with `HourlyServiceSelectedPrices` and the version of the tab, the availabilities of the whole
 * season or only of the periods that have them; 401 without a valid access token; 404
 * `service.not_found` for an unknown id.
 */
export const hourlyServicePricesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedHourlyService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  return versionedAnswer(request, hourlyPricesOf(row));
};

/**
 * What `GET /api/catalog/services/get-hourly-service-prices` answers besides the version: the version covers
 * it.
 */
function hourlyPricesOf(row: HourlyServiceRow): Omit<HourlyServiceSelectedPrices, 'version'> {
  const details = hourlyDetailsOf(row);
  return {
    price: details.price,
    vatRate: details.vatRate,
    isPeriodPricingEnabled: details.isPeriodPricingEnabled,
    availabilityOptions: details.availabilityOptions,
    periodAvailabilities: details.periodAvailabilities.filter(
      ({ idPeriod, availabilityOptions }) =>
        availabilityOptions.length > 0 && isPeriodOfSeason(idPeriod),
    ),
    idSectors: details.idSectors,
    isOnlinePurchaseEnabled: details.isOnlinePurchaseEnabled,
  };
}

/**
 * `GET /api/catalog/services/get-hourly-service-booking-options?idHourlyService=…`: the Prenotazioni tab of
 * the edit panel, `{ bookingOptions, version }`: the booking options (an empty array when there are
 * none) and the version of the tab. 401 without a valid access token; 404 `service.not_found` for
 * an unknown id.
 */
export const hourlyServiceBookingOptionsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedHourlyService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  return versionedAnswer(request, hourlyBookingOptionsOf(row));
};

/**
 * What `GET /api/catalog/services/get-hourly-service-booking-options` answers besides the version: the
 * version covers it.
 */
function hourlyBookingOptionsOf(
  row: HourlyServiceRow,
): Omit<HourlyServiceSelectedBookingOptions, 'version'> {
  return { bookingOptions: hourlyDetailsOf(row).bookingOptions };
}

type CreateHourlyServiceBody = Partial<HourlyServiceAddItemRequest>;

/**
 * `POST /api/catalog/services/create-hourly-service` with `HourlyServiceAddItemRequest`: the new hourly
 * service goes into the list. 201 with its id alone; 401 without a valid access token; 400 with one
 * error per wrong field (see `translationErrors`, `hourlyPriceErrors`, `missingVatErrors` and
 * `hourlyBookingErrors`); 422 and 404 of its references (`hourlyReferenceProblem`).
 */
export const createHourlyServiceMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as CreateHourlyServiceBody;
  const property = DEMO_PROPERTY;
  const language = request.headers.get('Accept-Language') ?? 'it';
  const errors = [
    ...translationErrors(body),
    ...iconErrors(body.icon, Object.values(StandardServiceIcon)),
    ...hourlyPriceErrors(body),
    ...missingVatErrors(body, availabilitiesOf(body)),
    ...hourlyBookingErrors(body),
  ];
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const missing = hourlyReferenceProblem(request, body);
  if (missing) {
    return missing;
  }
  const idHourlyService = crypto.randomUUID();
  HOURLY_SERVICE_DETAILS.set(
    idHourlyService,
    structuredClone({
      ...onlyFieldsOf(
        HourlyServiceAddItemRequest,
        withAllTimeSlotIds(body, new Set()) as HourlyServiceAddItemRequest,
      ),
      vatRate: hourlyVatRate(body),
    }),
  );
  HOURLY_SERVICES.push({
    propertyId: property.id,
    idHourlyService,
    serviceName: nameToSave(body.translations ?? [], language),
  });
  return of(new HttpResponse({ status: 201, url: request.url, body: idHourlyService })).pipe(
    delay(600),
  );
};

/** The availabilities in force and those of the booking options. */
function availabilitiesOf(body: CreateHourlyServiceBody): ServiceAvailabilityOption[] {
  return [
    ...(body.isPeriodPricingEnabled
      ? (body.periodAvailabilities ?? []).flatMap((period) => period.availabilityOptions)
      : (body.availabilityOptions ?? [])),
    ...(body.bookingOptions ?? []).flatMap(({ availabilityOptions }) => availabilityOptions ?? []),
  ];
}

/** Without a VAT of the service, that of its first availability. */
function hourlyVatRate(body: CreateHourlyServiceBody): number | null {
  return (
    body.vatRate ?? availabilitiesOf(body).find(({ vatRate }) => vatRate !== null)?.vatRate ?? null
  );
}

/** As `referenceProblem`, for the availabilities by period. */
function hourlyReferenceProblem(
  request: HttpRequest<unknown>,
  body: CreateHourlyServiceBody,
  saved: readonly ServicePeriodAvailability[] = [],
): Observable<never> | null {
  return (
    hourlyVatRateNotAllowed(request, body) ??
    missingPeriod(
      request,
      (body.periodAvailabilities ?? []).map(({ idPeriod }) => idPeriod),
      saved.map(({ idPeriod }) => idPeriod),
    ) ??
    missingSector(request, body.idSectors)
  );
}

function hourlyVatRateNotAllowed(
  request: HttpRequest<unknown>,
  body: CreateHourlyServiceBody,
): Observable<never> | null {
  const notAllowed = [body.vatRate, ...availabilitiesOf(body).map(({ vatRate }) => vatRate)].find(
    (vatRate) => vatRateNotAllowed(request, vatRate),
  );
  return vatRateNotAllowed(request, notAllowed);
}

/** The VAT of the service or of all its availabilities, not for a service already without it. */
function missingVatErrors(
  body: CreateHourlyServiceBody,
  availabilities: readonly ServiceAvailabilityOption[],
  canLackVat = false,
): MockFieldError[] {
  return body.vatRate == null &&
    !canLackVat &&
    !(availabilities.length && availabilities.every(({ vatRate }) => vatRate !== null))
    ? [{ field: 'vatRate', code: ApiErrorCode.ValidationInvalid }]
    : [];
}

/** The Prezzi tab: the price, the VAT, the availabilities of the kind in force only. */
function hourlyPriceErrors(body: CreateHourlyServiceBody): MockFieldError[] {
  const errors = [...requiredPriceErrors('price', body.price), ...sectorErrors(body.idSectors)];
  if (isVatOutOfRange(body.vatRate)) {
    errors.push({ field: 'vatRate', code: ApiErrorCode.ValidationInvalid });
  }
  const periods = body.periodAvailabilities ?? [];
  if ((body.availabilityOptions?.length ?? 0) > MAX_AVAILABILITY_QUANTITY) {
    errors.push({ field: 'availabilityOptions', code: ApiErrorCode.ValidationInvalid });
  }
  if (
    periods.length > MAX_PERIOD_QUANTITY ||
    new Set(periods.map(({ idPeriod }) => idPeriod)).size !== periods.length ||
    periods.some(
      ({ availabilityOptions }) => availabilityOptions.length > MAX_AVAILABILITY_QUANTITY,
    )
  ) {
    errors.push({ field: 'periodAvailabilities', code: ApiErrorCode.ValidationInvalid });
  }
  const notInForce = body.isPeriodPricingEnabled ? 'availabilityOptions' : 'periodAvailabilities';
  if (body[notInForce]?.length) {
    errors.push({ field: notInForce, code: ApiErrorCode.ValidationInvalid });
  }
  return [
    ...errors,
    ...(body.availabilityOptions ?? []).flatMap((option, index) =>
      availabilityErrors(option, `availabilityOptions[${index}]`),
    ),
    ...(body.periodAvailabilities ?? []).flatMap((period, periodIndex) =>
      period.availabilityOptions.flatMap((option, index) =>
        availabilityErrors(
          option,
          `periodAvailabilities[${periodIndex}].availabilityOptions[${index}]`,
        ),
      ),
    ),
  ];
}

function hourlyBookingErrors(body: CreateHourlyServiceBody): MockFieldError[] {
  return [
    ...bookingOptionErrors(body.bookingOptions),
    ...(body.bookingOptions ?? []).flatMap(({ availabilityOptions }, index): MockFieldError[] =>
      Array.isArray(availabilityOptions) && availabilityOptions.length <= MAX_AVAILABILITY_QUANTITY
        ? availabilityOptions.flatMap((availability, availabilityIndex) =>
            availabilityErrors(
              availability,
              `bookingOptions[${index}].availabilityOptions[${availabilityIndex}]`,
            ),
          )
        : [
            {
              field: `bookingOptions[${index}].availabilityOptions`,
              code: ApiErrorCode.ValidationInvalid,
            },
          ],
    ),
  ];
}

function availabilityErrors(option: ServiceAvailabilityOption, at: string): MockFieldError[] {
  const errors: MockFieldError[] = [];
  if (isNotLater(option.endTime, option.startTime)) {
    errors.push({ field: `${at}.endTime`, code: ApiErrorCode.ValidationInvalid });
  }
  if (!option.daysOfWeek.every((day) => isBetween(day, 1, DAYS_OF_WEEK.length))) {
    errors.push({ field: `${at}.daysOfWeek`, code: ApiErrorCode.ValidationInvalid });
  }
  const timeSlots = option.timeSlotPrices.map(({ timeSlot }) => timeSlot);
  if (
    new Set(timeSlots).size !== timeSlots.length ||
    !timeSlots.every((timeSlot) => TIME_SLOTS.includes(timeSlot) || isOtherTimeSlot(timeSlot))
  ) {
    errors.push({ field: `${at}.timeSlotPrices`, code: ApiErrorCode.ValidationInvalid });
  }
  option.timeSlotPrices.forEach(({ timeSlot, isEnabled, price }, index) => {
    // The durations the frontend does not show are accepted as they are.
    if (price !== null || (isEnabled && !isOtherTimeSlot(timeSlot))) {
      errors.push(...requiredPriceErrors(`${at}.timeSlotPrices[${index}].price`, price));
    }
  });
  const minutes = option.customTimeSlotMinuteQuantity;
  if (minutes === null) {
    if (option.isCustomTimeSlotEnabled || option.customTimeSlotPrice !== null) {
      errors.push({
        field: `${at}.customTimeSlotMinuteQuantity`,
        code: ApiErrorCode.ValidationRequired,
      });
    }
  } else if (minutes < 1 || minutes > MAX_CUSTOM_TIME_SLOT_MINUTES) {
    errors.push({
      field: `${at}.customTimeSlotMinuteQuantity`,
      code: ApiErrorCode.ValidationOutOfRange,
      args: { from: 1, to: MAX_CUSTOM_TIME_SLOT_MINUTES },
    });
  }
  if (option.isCustomTimeSlotEnabled || option.customTimeSlotPrice !== null) {
    errors.push(...requiredPriceErrors(`${at}.customTimeSlotPrice`, option.customTimeSlotPrice));
  }
  if (isVatOutOfRange(option.vatRate)) {
    errors.push({
      field: `${at}.vatRate`,
      code: ApiErrorCode.ValidationOutOfRange,
      args: { from: 0, to: 100 },
    });
  }
  if (
    option.maxBookingPerTimeSlotQuantity !== null &&
    (option.maxBookingPerTimeSlotQuantity < 1 ||
      option.maxBookingPerTimeSlotQuantity > MAX_SERVICE_BOOKING_QUANTITY)
  ) {
    errors.push({
      field: `${at}.maxBookingPerTimeSlotQuantity`,
      code: ApiErrorCode.ValidationOutOfRange,
      args: { from: 1, to: MAX_SERVICE_BOOKING_QUANTITY },
    });
  }
  return errors;
}

function isVatOutOfRange(vatRate: number | null | undefined): boolean {
  return vatRate != null && (vatRate <= 0 || vatRate >= 100);
}

type UpdateHourlyServiceBody = CreateHourlyServiceBody & { idHourlyService?: unknown };

/**
 * The common part of the three updates of the edit panel: 401 without a valid access token; 400 with
 * one error per wrong field; 404 `service.not_found` for an `idHourlyService` that is not one of
 * its hourly services; 400 for what depends on
 * the saved service (`savedErrorsOf`); 409 `resource.version_conflict` when `If-Match` is not the
 * version of the data of the tab (`dataOf`); 422 and 404 of its references (`hourlyReferenceProblem`);
 * otherwise `apply` changes the data of its tab and the answer is 204 without a body, with their new
 * version in its `ETag`.
 */
function updateHourlyService(
  request: HttpRequest<unknown>,
  dataOf: (row: HourlyServiceRow) => unknown,
  errorsOf: (body: UpdateHourlyServiceBody) => MockFieldError[],
  apply: (
    details: HourlyServiceAddItemRequest,
    body: UpdateHourlyServiceBody,
    row: HourlyServiceRow,
  ) => void,
  savedErrorsOf: (
    body: UpdateHourlyServiceBody,
    details: HourlyServiceAddItemRequest,
  ) => MockFieldError[] = () => [],
  bookedOf: (
    body: UpdateHourlyServiceBody,
    details: HourlyServiceAddItemRequest,
  ) => Observable<never> | null = () => null,
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as UpdateHourlyServiceBody;
  const property = DEMO_PROPERTY;
  const errors = errorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const row = HOURLY_SERVICES.find(
    (item) => item.idHourlyService === body.idHourlyService && item.propertyId === property.id,
  );
  if (!row?.idHourlyService) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const savedErrors = savedErrorsOf(body, hourlyDetailsOf(row));
  if (savedErrors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors: savedErrors });
  }
  const conflict = versionConflict(request, dataOf(row));
  if (conflict) {
    return conflict;
  }
  const missing = hourlyReferenceProblem(request, body, hourlyDetailsOf(row).periodAvailabilities);
  if (missing) {
    return missing;
  }
  const booked = bookedOf(body, hourlyDetailsOf(row));
  if (booked) {
    return booked;
  }
  const details = structuredClone(hourlyDetailsOf(row));
  apply(details, structuredClone(body), row);
  HOURLY_SERVICE_DETAILS.set(row.idHourlyService, details);
  return savedWithVersion(request, dataOf(row));
}

/**
 * `POST /api/catalog/services/update-hourly-service-general` with `HourlyServiceUpdateGeneralRequest`:
 * names, descriptions, icon and Metti in evidenza; the list shows the new name (language of
 * `Accept-Language`). Errors as the creation (see `standardGeneralErrors`).
 */
export const updateHourlyServiceGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  const language = request.headers.get('Accept-Language') ?? 'it';
  return updateHourlyService(
    request,
    hourlyGeneralInfoOf,
    translationErrors,
    (details, body, row) => {
      details.defaultLanguage = body.defaultLanguage ?? null;
      details.translations = body.translations ?? [];
      details.icon = body.icon ?? null;
      details.isHighlighted = body.isHighlighted === true;
      row.serviceName = nameToSave(details.translations, language) ?? row.serviceName;
      if (details.icon !== null) {
        SERVICE_IMAGES.delete(row.idHourlyService ?? '');
      }
    },
    (body, details) => iconErrors(body.icon, Object.values(StandardServiceIcon), details.icon),
  );
};

/**
 * `POST /api/catalog/services/update-hourly-service-prices` with `HourlyServiceUpdatePricesRequest`: the
 * Prezzi tab (see `hourlyPriceErrors`). A service already without VAT can stay so.
 */
export const updateHourlyServicePricesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateHourlyService(
    request,
    hourlyPricesOf,
    hourlyPriceErrors,
    (details, body) => {
      details.price = body.price ?? null;
      if (details.vatRate !== null || body.vatRate != null) {
        details.vatRate = hourlyVatRate({ ...body, bookingOptions: details.bookingOptions });
      }
      const sent = withAllTimeSlotIds(body, savedTimeSlotIds(details));
      details.isPeriodPricingEnabled = body.isPeriodPricingEnabled === true;
      details.availabilityOptions = sent.availabilityOptions ?? [];
      details.periodAvailabilities = sent.periodAvailabilities ?? [];
      details.idSectors = body.idSectors ?? [];
      details.isOnlinePurchaseEnabled = body.isOnlinePurchaseEnabled === true;
    },
    (body, details) =>
      missingVatErrors(
        body,
        availabilitiesOf({ ...body, bookingOptions: details.bookingOptions }),
        details.vatRate === null,
      ),
    (body, details) =>
      timeSlotInUse(request, priceAvailabilitiesOf(details), priceAvailabilitiesOf(body)),
  );

/**
 * `POST /api/catalog/services/update-hourly-service-booking` with `HourlyServiceUpdateBookingRequest`: the
 * booking options of the Prenotazioni tab, all of them (see `hourlyBookingErrors`).
 */
export const updateHourlyServiceBookingMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateHourlyService(
    request,
    hourlyBookingOptionsOf,
    hourlyBookingErrors,
    (details, body) => {
      details.bookingOptions =
        withAllTimeSlotIds(body, savedTimeSlotIds(details)).bookingOptions ?? [];
    },
    undefined,
    (body, details) =>
      timeSlotInUse(
        request,
        details.bookingOptions.flatMap(({ availabilityOptions }) => availabilityOptions),
        (body.bookingOptions ?? []).flatMap(({ availabilityOptions }) => availabilityOptions ?? []),
      ),
  );

type AutomaticPriceRow = AutomaticPriceItem & { propertyId: number };

const AUTOMATIC_PRICES: AutomaticPriceRow[] = [
  {
    propertyId: 1,
    idAutomaticPrice: '7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01',
    serviceName: 'Coperto',
    price: 2,
  },
  {
    propertyId: 1,
    idAutomaticPrice: '7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d02',
    serviceName: 'Servizio in spiaggia',
    price: 1.5,
  },
];

/** Of a period, as `SaveAutomaticPriceRequestValidator`. */
const MAX_TIME_SLOT_QUANTITY = 20;
const AUTOMATIC_PRICE_SORT_FIELDS = ['serviceName', 'price'] as const;

/**
 * The data of the add panel of an automatic price, by id: those created with the panel and Coperto;
 * the other example rows get theirs from the list (see `automaticDetailsOf`).
 */
const AUTOMATIC_PRICE_DETAILS = new Map<string, AutomaticPriceAddItemRequest>([
  [
    '7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01',
    Object.assign(new AutomaticPriceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: 'Coperto',
          description: 'Coperto a persona per i servizi del bar.',
        },
        {
          language: Language.En,
          serviceName: 'Cover charge',
          description: 'Cover charge per person for the bar services.',
        },
      ],
      icon: BarServiceIcon.Cutlery,
      price: 2,
      vatRate: 10,
      isOnlinePurchaseEnabled: true,
      validityPeriods: [
        {
          dateFrom: '2026-06-01T00:00:00.000Z',
          dateTo: '2026-09-30T00:00:00.000Z',
          daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
          timeSlots: [
            { startTime: '12:00', endTime: '15:00' },
            { startTime: '19:00', endTime: '23:00' },
          ],
        },
      ],
      idBarServices: [
        '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01',
        '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02',
      ],
      idStandardServices: ['9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01'],
      idHourlyServices: ['4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01'],
      isPricePerServiceEnabled: true,
      idSectors: ['5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01'],
    }),
  ],
]);

/** As `ServiceItemsService.RemoveAsync`: a deleted service is not in the automatic prices any more. */
function leaveAutomaticPrices(idService: string): void {
  const without = (ids: readonly string[]): string[] => ids.filter((id) => id !== idService);
  for (const [idAutomaticPrice, details] of AUTOMATIC_PRICE_DETAILS) {
    AUTOMATIC_PRICE_DETAILS.set(idAutomaticPrice, {
      ...details,
      idBarServices: without(details.idBarServices),
      idStandardServices: without(details.idStandardServices),
      idHourlyServices: without(details.idHourlyServices),
    });
  }
}

/** The services of a tab as `{ id, value }`, with the name and the order of its table. */
function serviceItemsOf<
  Row extends { propertyId: number; serviceName: string | null },
  Details extends { translations: ServiceTranslation[] },
>(request: HttpRequest<unknown>, table: ServiceTable<Row, Details>): ComboboxItem[] {
  return table.rows
    .filter((row) => row.propertyId === DEMO_PROPERTY.id)
    .map((row) => ({
      id: String(row[table.idField]),
      value: shownName(table, row, languageOf(request)) ?? '',
    }))
    .sort((first, second) => naturalOrder(first.value, second.value));
}

function serviceIdsOf<
  Row extends { propertyId: number; serviceName: string | null },
  Details extends { translations: ServiceTranslation[] },
>(table: ServiceTable<Row, Details>): string[] {
  return table.rows
    .filter((row) => row.propertyId === DEMO_PROPERTY.id)
    .map((row) => String(row[table.idField]));
}

/** Every id, when the list is given, of a service of the property. */
function areServicesOf<Row extends { propertyId: number }>(
  ids: unknown,
  rows: readonly Row[],
  propertyId: number,
  idOf: (row: Row) => string | null,
): boolean {
  return (
    !Array.isArray(ids) ||
    ids.every((id) => rows.some((row) => row.propertyId === propertyId && idOf(row) === id))
  );
}

/**
 * `GET /api/catalog/automatic-prices/get-automatic-price-services`: the bar, standard and hourly services of the
 * property, as `{ id, value }` with the name, for "Validità sui servizi". 401 without a valid
 * access token.
 */
export const automaticPriceServicesMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const answer: AutomaticPriceServices = {
    barServices: serviceItemsOf(request, BAR_SERVICE_TABLE),
    standardServices: serviceItemsOf(request, STANDARD_SERVICE_TABLE),
    hourlyServices: serviceItemsOf(request, HOURLY_SERVICE_TABLE),
  };
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(300));
};

type CreateAutomaticPriceBody = Partial<AutomaticPriceAddItemRequest>;

/**
 * `POST /api/catalog/automatic-prices/create-automatic-price` with `AutomaticPriceAddItemRequest`: the new automatic
 * price goes into the list. 201 with its id alone; 401 without a valid access token; 400 with one
 * error per wrong field (see `automaticGeneralErrors` and `automaticPriceErrors`); 422
 * `catalog.vat_rate_not_allowed`; 404 `service.not_found` and `catalog.sector_not_found` for a
 * service or a sector that is not one of the property.
 */
export const createAutomaticPriceMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as CreateAutomaticPriceBody;
  const property = DEMO_PROPERTY;
  const language = request.headers.get('Accept-Language') ?? 'it';
  const errors = [...automaticGeneralErrors(body), ...automaticPriceErrors(body)];
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const vatProblem = vatRateNotAllowed(request, body.vatRate);
  if (vatProblem) {
    return vatProblem;
  }
  if (!areAutomaticServicesOf(body, property.id)) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const missing = missingSector(request, body.idSectors);
  if (missing) {
    return missing;
  }
  const idAutomaticPrice = crypto.randomUUID();
  AUTOMATIC_PRICE_DETAILS.set(
    idAutomaticPrice,
    structuredClone(
      onlyFieldsOf(AutomaticPriceAddItemRequest, body as AutomaticPriceAddItemRequest),
    ),
  );
  AUTOMATIC_PRICES.push({
    propertyId: property.id,
    idAutomaticPrice,
    serviceName: nameToSave(body.translations ?? [], language),
    price: body.price ?? null,
  });
  return of(new HttpResponse({ status: 201, url: request.url, body: idAutomaticPrice })).pipe(
    delay(600),
  );
};

/**
 * `POST /api/catalog/automatic-prices/{id}/image` with the image in the multipart field `file`: it
 * replaces the icon or the image of the automatic price, as for the services
 * (`uploadServiceImageMock`). 404 `service.automatic_price_not_found` for an unknown id.
 */
export const uploadAutomaticPriceImageMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  withImage(request, (image) => {
    const row = automaticPriceOfImage(request);
    if (!row?.idAutomaticPrice) {
      return problem(request, 404, ApiErrorCode.ServiceAutomaticPriceNotFound);
    }
    AUTOMATIC_PRICE_DETAILS.set(row.idAutomaticPrice, {
      ...structuredClone(automaticDetailsOf(row)),
      icon: null,
    });
    SERVICE_IMAGES.set(row.idAutomaticPrice, URL.createObjectURL(image));
    return of(new HttpResponse({ status: 200, url: request.url, body: {} })).pipe(delay(600));
  });

/**
 * `DELETE /api/catalog/automatic-prices/{id}/image`: the automatic price has no image any more, as
 * for the services (`deleteServiceImageMock`).
 */
export const deleteAutomaticPriceImageMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = automaticPriceOfImage(request);
  if (!row?.idAutomaticPrice) {
    return problem(request, 404, ApiErrorCode.ServiceAutomaticPriceNotFound);
  }
  SERVICE_IMAGES.delete(row.idAutomaticPrice);
  return of(new HttpResponse({ status: 200, url: request.url, body: {} })).pipe(delay(600));
};

/** The automatic price of the id before `/image`, if it exists. */
function automaticPriceOfImage(request: HttpRequest<unknown>): AutomaticPriceRow | undefined {
  const idAutomaticPrice = decodeURIComponent(request.url.split('/').at(-2) ?? '');
  return AUTOMATIC_PRICES.find((row) => row.idAutomaticPrice === idAutomaticPrice);
}

/**
 * The data of the add panel of an automatic price: the saved one, or a minimal one from the list, of
 * all the services there are the first time.
 */
function automaticDetailsOf(row: AutomaticPriceRow): AutomaticPriceAddItemRequest {
  const saved = AUTOMATIC_PRICE_DETAILS.get(row.idAutomaticPrice ?? '');
  if (saved) {
    return saved;
  }
  const details = Object.assign(new AutomaticPriceAddItemRequest(), {
    translations: [
      {
        language: Language.It,
        serviceName: row.serviceName,
        description: 'Prezzo automatico dello stabilimento.',
      },
    ],
    price: row.price,
    vatRate: 10,
    idBarServices: serviceIdsOf(BAR_SERVICE_TABLE),
    idStandardServices: serviceIdsOf(STANDARD_SERVICE_TABLE),
    idHourlyServices: serviceIdsOf(HOURLY_SERVICE_TABLE),
  });
  AUTOMATIC_PRICE_DETAILS.set(row.idAutomaticPrice ?? '', details);
  return details;
}

/** The automatic price of the `idAutomaticPrice` of the query string, if it exists. */
function requestedAutomaticPrice(request: HttpRequest<unknown>): AutomaticPriceRow | undefined {
  const idAutomaticPrice = request.params.get('idAutomaticPrice');
  return AUTOMATIC_PRICES.find((row) => row.idAutomaticPrice === idAutomaticPrice);
}

/**
 * `GET /api/catalog/automatic-prices/get-automatic-price-general-info?idAutomaticPrice=…`: the Info Generali tab of
 * the edit panel. 200 with `AutomaticPriceSelectedGeneralInfo` and the version of the tab, only the
 * languages written and the uploaded image, which the version does not cover; 401 without a valid
 * access token; 404 `service.automatic_price_not_found` for an unknown id.
 */
export const automaticPriceGeneralInfoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedAutomaticPrice(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceAutomaticPriceNotFound);
  }
  const imageUrl = SERVICE_IMAGES.get(row.idAutomaticPrice ?? '');
  return versionedAnswer(request, automaticGeneralInfoOf(row), {
    imageUrl: imageUrl ? completeLink(imageUrl) : null,
  });
};

/**
 * What `GET /api/catalog/automatic-prices/get-automatic-price-general-info` answers besides the version: the version
 * covers it.
 */
function automaticGeneralInfoOf(
  row: AutomaticPriceRow,
): Omit<AutomaticPriceSelectedGeneralInfo, 'imageUrl' | 'version'> {
  const details = automaticDetailsOf(row);
  return {
    idAutomaticPrice: row.idAutomaticPrice,
    defaultLanguage: details.defaultLanguage ?? Language.It,
    translations: details.translations.filter(
      ({ serviceName, description }) => serviceName || description,
    ),
    icon: details.icon,
  };
}

/**
 * `GET /api/catalog/automatic-prices/get-automatic-price-prices-validity?idAutomaticPrice=…`: the Prezzi e Validità
 * tab of the edit panel. 200 with `AutomaticPriceSelectedPricesValidity` and the version of the
 * tab; 401 without a valid access token; 404 `service.automatic_price_not_found` for an unknown id.
 */
export const automaticPricePricesValidityMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedAutomaticPrice(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceAutomaticPriceNotFound);
  }
  return versionedAnswer(request, automaticPricesValidityOf(row));
};

/**
 * What `GET /api/catalog/automatic-prices/get-automatic-price-prices-validity` answers besides the version: the
 * version covers it.
 */
function automaticPricesValidityOf(
  row: AutomaticPriceRow,
): Omit<AutomaticPriceSelectedPricesValidity, 'version'> {
  const details = automaticDetailsOf(row);
  return {
    price: details.price,
    vatRate: details.vatRate,
    isOnlinePurchaseEnabled: details.isOnlinePurchaseEnabled,
    validityPeriods: details.validityPeriods,
    idBarServices: details.idBarServices,
    idStandardServices: details.idStandardServices,
    idHourlyServices: details.idHourlyServices,
    isPricePerServiceEnabled: details.isPricePerServiceEnabled,
    idSectors: details.idSectors,
  };
}

type UpdateAutomaticPriceBody = CreateAutomaticPriceBody & { idAutomaticPrice?: unknown };

/**
 * The common part of the two updates of the edit panel: 401 without a valid access token; 400 with
 * one error per wrong field; 404 `service.automatic_price_not_found` for an `idAutomaticPrice` that is not one of
 * its automatic prices; 400 for what depends on
 * the saved one (`savedErrorsOf`); 409 `resource.version_conflict` when `If-Match` is not the version
 * of the data of the tab (`dataOf`); 422 `catalog.vat_rate_not_allowed`;
 * 404 `service.not_found` and `catalog.sector_not_found` for a service or a sector that is not one of
 * the property; otherwise `apply` changes the data of its tab and the answer is 204 without a body,
 * with their new version in its `ETag`.
 */
function updateAutomaticPrice(
  request: HttpRequest<unknown>,
  dataOf: (row: AutomaticPriceRow) => unknown,
  errorsOf: (body: UpdateAutomaticPriceBody) => MockFieldError[],
  apply: (
    details: AutomaticPriceAddItemRequest,
    body: UpdateAutomaticPriceBody,
    row: AutomaticPriceRow,
  ) => void,
  savedErrorsOf: (
    body: UpdateAutomaticPriceBody,
    details: AutomaticPriceAddItemRequest,
  ) => MockFieldError[] = () => [],
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as UpdateAutomaticPriceBody;
  const property = DEMO_PROPERTY;
  const errors = errorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const row = AUTOMATIC_PRICES.find(
    (item) => item.idAutomaticPrice === body.idAutomaticPrice && item.propertyId === property.id,
  );
  if (!row?.idAutomaticPrice) {
    return problem(request, 404, ApiErrorCode.ServiceAutomaticPriceNotFound);
  }
  const savedErrors = savedErrorsOf(body, automaticDetailsOf(row));
  if (savedErrors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors: savedErrors });
  }
  const conflict = versionConflict(request, dataOf(row));
  if (conflict) {
    return conflict;
  }
  const vatProblem = vatRateNotAllowed(request, body.vatRate);
  if (vatProblem) {
    return vatProblem;
  }
  if (!areAutomaticServicesOf(body, property.id)) {
    return problem(request, 404, ApiErrorCode.ServiceNotFound);
  }
  const missing = missingSector(request, body.idSectors);
  if (missing) {
    return missing;
  }
  const details = structuredClone(automaticDetailsOf(row));
  apply(details, structuredClone(body), row);
  AUTOMATIC_PRICE_DETAILS.set(row.idAutomaticPrice, details);
  return savedWithVersion(request, dataOf(row));
}

/**
 * `POST /api/catalog/automatic-prices/update-automatic-price-general` with `AutomaticPriceUpdateGeneralRequest`:
 * names, descriptions and icon; the list shows the new name (language of `Accept-Language`). Errors
 * as the creation.
 */
export const updateAutomaticPriceGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  const language = request.headers.get('Accept-Language') ?? 'it';
  return updateAutomaticPrice(
    request,
    automaticGeneralInfoOf,
    translationErrors,
    (details, body, row) => {
      details.defaultLanguage = body.defaultLanguage ?? null;
      details.translations = body.translations ?? [];
      details.icon = body.icon ?? null;
      row.serviceName = nameToSave(details.translations, language) ?? row.serviceName;
      if (details.icon !== null) {
        SERVICE_IMAGES.delete(row.idAutomaticPrice ?? '');
      }
    },
    (body, details) => iconErrors(body.icon, AUTOMATIC_PRICE_ICONS, details.icon),
  );
};

/**
 * `POST /api/catalog/automatic-prices/update-automatic-price-prices-validity` with
 * `AutomaticPriceUpdatePricesValidityRequest`: the Prezzi e Validità tab; the list shows the new
 * price. Errors as the creation.
 */
export const updateAutomaticPricePricesValidityMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateAutomaticPrice(
    request,
    automaticPricesValidityOf,
    automaticPriceErrors,
    (details, body, row) => {
      details.price = body.price ?? null;
      details.vatRate = body.vatRate ?? null;
      details.isOnlinePurchaseEnabled = body.isOnlinePurchaseEnabled === true;
      details.validityPeriods = body.validityPeriods ?? [];
      details.idBarServices = body.idBarServices ?? [];
      details.idStandardServices = body.idStandardServices ?? [];
      details.idHourlyServices = body.idHourlyServices ?? [];
      details.isPricePerServiceEnabled = body.isPricePerServiceEnabled === true;
      details.idSectors = body.idSectors ?? [];
      row.price = details.price;
    },
  );

/** The services of the body, when given, all of the property. */
function areAutomaticServicesOf(body: CreateAutomaticPriceBody, propertyId: number): boolean {
  return (
    areServicesOf(body.idBarServices, BAR_SERVICES, propertyId, (row) => row.idBarService) &&
    areServicesOf(
      body.idStandardServices,
      STANDARD_SERVICES,
      propertyId,
      (row) => row.idStandardService,
    ) &&
    areServicesOf(body.idHourlyServices, HOURLY_SERVICES, propertyId, (row) => row.idHourlyService)
  );
}

function automaticGeneralErrors(body: CreateAutomaticPriceBody): MockFieldError[] {
  return [...translationErrors(body), ...iconErrors(body.icon, AUTOMATIC_PRICE_ICONS)];
}

/**
 * The price always, the VAT when given, the days and the time slots of every period in their order;
 * a service at least.
 */
function automaticPriceErrors(body: CreateAutomaticPriceBody): MockFieldError[] {
  const hasServices = [body.idBarServices, body.idStandardServices, body.idHourlyServices].some(
    (ids) => ids?.length,
  );
  return [
    ...(hasServices ? [] : [{ field: 'idBarServices', code: ApiErrorCode.ValidationRequired }]),
    ...requiredPriceErrors('price', body.price),
    ...((body.validityPeriods?.length ?? 0) > MAX_PERIOD_QUANTITY
      ? [{ field: 'validityPeriods', code: ApiErrorCode.ValidationInvalid }]
      : []),
    ...(isVatOutOfRange(body.vatRate)
      ? [{ field: 'vatRate', code: ApiErrorCode.ValidationInvalid }]
      : []),
    ...(body.validityPeriods ?? []).flatMap(
      ({ dateFrom, dateTo, daysOfWeek, timeSlots }, index): MockFieldError[] => [
        ...(dateFrom && dateTo && dateTo < dateFrom
          ? [
              {
                field: `validityPeriods[${index}].dateTo`,
                code: ApiErrorCode.ValidationEndBeforeStart,
              },
            ]
          : []),
        ...(daysOfWeek.every((day) => isBetween(day, 1, DAYS_OF_WEEK.length))
          ? []
          : [
              {
                field: `validityPeriods[${index}].daysOfWeek`,
                code: ApiErrorCode.ValidationInvalid,
              },
            ]),
        ...(timeSlots.length <= MAX_TIME_SLOT_QUANTITY &&
        timeSlots.every(({ startTime, endTime }) => startTime && endTime && endTime > startTime)
          ? []
          : [
              {
                field: `validityPeriods[${index}].timeSlots`,
                code: ApiErrorCode.ValidationInvalid,
              },
            ]),
      ],
    ),
  ];
}

/** The icons of the bar services and of the other services. */
const AUTOMATIC_PRICE_ICONS: readonly string[] = [
  ...Object.values(BarServiceIcon),
  ...Object.values(StandardServiceIcon),
];

const AUTOMATIC_PRICE_TABLE = {
  rows: AUTOMATIC_PRICES,
  idField: 'idAutomaticPrice' as const,
  details: AUTOMATIC_PRICE_DETAILS,
  detailsOf: automaticDetailsOf,
  notFoundCode: ApiErrorCode.ServiceAutomaticPriceNotFound,
  copyMore: copyImage,
  copyError: ({ vatRate, idSectors }: AutomaticPriceAddItemRequest) =>
    copyError([vatRate], idSectors),
};

/** `POST /api/catalog/automatic-prices/automatic-price-list`: one page of the automatic prices (see `serviceListAnswer`). */
export const automaticPriceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  serviceListAnswer(
    request,
    AUTOMATIC_PRICE_TABLE,
    AutomaticPriceItem,
    AUTOMATIC_PRICE_SORT_FIELDS,
  );

type TableServiceRow = TableServiceItem & { propertyId: number };

const TABLE_SERVICES: TableServiceRow[] = (
  [
    ['01', 'Pranzo'],
    ['02', 'Cena'],
    ['03', 'Colazione'],
  ] as const
).map(([suffix, serviceName]) => ({
  propertyId: 1,
  idTableService: `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a7${suffix}`,
  serviceName,
}));

const MAX_DAY_TIME_SLOT_QUANTITY = 50;
const TABLE_SERVICE_SORT_FIELDS = ['serviceName'] as const;

/**
 * The data of the add panel of a table service, by id: those created with the panel and Pranzo; the
 * other example rows get theirs from the list (see `tableDetailsOf`).
 */
const TABLE_SERVICE_DETAILS = new Map<string, TableServiceAddItemRequest>([
  [
    '2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701',
    Object.assign(new TableServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: 'Pranzo',
          description: 'Tavoli del ristorante per il pranzo.',
        },
        {
          language: Language.En,
          serviceName: 'Lunch',
          description: 'Restaurant tables for lunch.',
        },
      ],
      isHighlighted: true,
      availabilities: [
        {
          dateFrom: '2026-06-01T00:00:00.000Z',
          dateTo: '2026-09-30T00:00:00.000Z',
          days: [2, 3, 4, 5, 6, 7].map((dayOfWeek) =>
            Object.assign(new TableServiceAvailabilityDay(), {
              dayOfWeek,
              isEnabled: true,
              startTime: '12:00',
              endTime: '15:00',
              otherTimeSlots: dayOfWeek > 5 ? [{ startTime: '19:00', endTime: '22:00' }] : [],
            }),
          ),
        },
      ],
      availabilityMode: TableServiceAvailabilityMode.Tables,
      tableGroups: [
        { tableQuantity: 10, seatPerTableQuantity: 2 },
        { tableQuantity: 8, seatPerTableQuantity: 4 },
        { tableQuantity: 6, seatPerTableQuantity: 5 },
      ],
      averageMealMinutes: 90,
      maxBookingPerTimeSlotQuantity: 8,
      bookingPayment: TableServiceBookingPayment.Deposit,
      depositMode: TableServiceDepositMode.Total,
      depositPercentage: 20,
      isOnlineBookingEnabled: true,
    }),
  ],
]);

const TABLE_SERVICE_TABLE = {
  rows: TABLE_SERVICES,
  idField: 'idTableService' as const,
  details: TABLE_SERVICE_DETAILS,
  detailsOf: tableDetailsOf,
  notFoundCode: ApiErrorCode.ServiceTableServiceNotFound,
};

/** `POST /api/catalog/table-services/table-service-list`: one page of the table services (e.g. lunch, dinner) (see `serviceListAnswer`). */
export const tableServiceListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  serviceListAnswer(request, TABLE_SERVICE_TABLE, TableServiceItem, TABLE_SERVICE_SORT_FIELDS);

/** `POST /api/catalog/services/delete-standard-service-item` with `{ idStandardServices }` (see `deleteServicesAnswer`). */
export const deleteStandardServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  deleteServicesAnswer(request, STANDARD_SERVICE_TABLE, 'idStandardServices');

/** `POST /api/catalog/services/duplicate-standard-service-item` with `{ idStandardServices }` (see `duplicateServicesAnswer`). */
export const duplicateStandardServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  duplicateServicesAnswer(request, STANDARD_SERVICE_TABLE, 'idStandardServices');

/** `POST /api/catalog/services/delete-hourly-service-item` with `{ idHourlyServices }` (see `deleteServicesAnswer`). */
export const deleteHourlyServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  deleteServicesAnswer(request, HOURLY_SERVICE_TABLE, 'idHourlyServices');

/** `POST /api/catalog/services/duplicate-hourly-service-item` with `{ idHourlyServices }` (see `duplicateServicesAnswer`). */
export const duplicateHourlyServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  duplicateServicesAnswer(request, HOURLY_SERVICE_TABLE, 'idHourlyServices');

/** `POST /api/catalog/automatic-prices/delete-automatic-price-item` with `{ idAutomaticPrices }` (see `deleteServicesAnswer`). */
export const deleteAutomaticPriceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  deleteServicesAnswer(request, AUTOMATIC_PRICE_TABLE, 'idAutomaticPrices');

/** `POST /api/catalog/automatic-prices/duplicate-automatic-price-item` with `{ idAutomaticPrices }` (see `duplicateServicesAnswer`). */
export const duplicateAutomaticPriceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  duplicateServicesAnswer(request, AUTOMATIC_PRICE_TABLE, 'idAutomaticPrices');

/** `POST /api/catalog/table-services/delete-table-service-item` with `{ idTableServices }` (see `deleteServicesAnswer`). */
export const deleteTableServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  deleteServicesAnswer(request, TABLE_SERVICE_TABLE, 'idTableServices');

/** `POST /api/catalog/table-services/duplicate-table-service-item` with `{ idTableServices }` (see `duplicateServicesAnswer`). */
export const duplicateTableServiceItemsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  duplicateServicesAnswer(request, TABLE_SERVICE_TABLE, 'idTableServices');

type CreateTableServiceBody = Partial<TableServiceAddItemRequest>;

/**
 * `POST /api/catalog/table-services/create-table-service` with `TableServiceAddItemRequest`: the new table service
 * goes into the list. 204 without a body; 401 without a valid access token; 400 with one error per
 * wrong field (see `translationErrors` and `tableServiceErrors`).
 */
export const createTableServiceMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as CreateTableServiceBody;
  const property = DEMO_PROPERTY;
  const language = request.headers.get('Accept-Language') ?? 'it';
  const errors = [...translationErrors(body), ...tableServiceErrors(body)];
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const idTableService = crypto.randomUUID();
  TABLE_SERVICE_DETAILS.set(
    idTableService,
    structuredClone(onlyFieldsOf(TableServiceAddItemRequest, body as TableServiceAddItemRequest)),
  );
  TABLE_SERVICES.push({
    propertyId: property.id,
    idTableService,
    serviceName: nameToSave(body.translations ?? [], language),
  });
  return of(new HttpResponse({ status: 204, url: request.url })).pipe(delay(600));
};

/** The data of the add panel of a table service: the saved one, or a minimal one from the list. */
function tableDetailsOf(row: TableServiceRow): TableServiceAddItemRequest {
  return (
    TABLE_SERVICE_DETAILS.get(row.idTableService ?? '') ??
    Object.assign(new TableServiceAddItemRequest(), {
      translations: [
        {
          language: Language.It,
          serviceName: row.serviceName,
          description: 'Servizio tavoli dello stabilimento.',
        },
      ],
      tableGroups: [{ tableQuantity: 5, seatPerTableQuantity: 4 }],
    })
  );
}

/** The table service of the `idTableService` of the query string, if it exists. */
function requestedTableService(request: HttpRequest<unknown>): TableServiceRow | undefined {
  const idTableService = request.params.get('idTableService');
  return TABLE_SERVICES.find((row) => row.idTableService === idTableService);
}

/**
 * `GET /api/catalog/table-services/get-table-service-general-info?idTableService=…`: the Info Generali tab of the
 * edit panel. 200 with `TableServiceSelectedGeneralInfo` and the version of the tab, only the
 * languages written; 401 without a valid access token; 404 `service.table_service_not_found` for an unknown id.
 */
export const tableServiceGeneralInfoMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedTableService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceTableServiceNotFound);
  }
  return versionedAnswer(request, tableGeneralInfoOf(row));
};

/**
 * What `GET /api/catalog/table-services/get-table-service-general-info` answers besides the version: the version
 * covers it.
 */
function tableGeneralInfoOf(
  row: TableServiceRow,
): Omit<TableServiceSelectedGeneralInfo, 'version'> {
  const details = tableDetailsOf(row);
  return {
    idTableService: row.idTableService,
    defaultLanguage: details.defaultLanguage ?? Language.It,
    translations: details.translations.filter(
      ({ serviceName, description }) => serviceName || description,
    ),
    isHighlighted: details.isHighlighted,
  };
}

/**
 * `GET /api/catalog/table-services/get-table-service-availability-bookings?idTableService=…`: the Disponibilità e
 * Prenotazioni tab of the edit panel. 200 with `TableServiceSelectedAvailabilityBookings` and the
 * version of the tab; 401 without a valid access token; 404 `service.table_service_not_found` for an unknown id.
 */
export const tableServiceAvailabilityBookingsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = requestedTableService(request);
  if (!row) {
    return problem(request, 404, ApiErrorCode.ServiceTableServiceNotFound);
  }
  return versionedAnswer(request, tableAvailabilityBookingsOf(row));
};

/**
 * What `GET /api/catalog/table-services/get-table-service-availability-bookings` answers besides the version: the
 * version covers it.
 */
function tableAvailabilityBookingsOf(
  row: TableServiceRow,
): Omit<TableServiceSelectedAvailabilityBookings, 'version'> {
  const details = tableDetailsOf(row);
  return {
    availabilities: details.availabilities,
    availabilityMode: details.availabilityMode,
    tableGroups: details.tableGroups,
    totalSeatQuantity: details.totalSeatQuantity,
    averageMealMinutes: details.averageMealMinutes,
    maxBookingPerTimeSlotQuantity: details.maxBookingPerTimeSlotQuantity,
    minSeatPerBookingQuantity: details.minSeatPerBookingQuantity,
    maxSeatPerBookingQuantity: details.maxSeatPerBookingQuantity,
    bookingPayment: details.bookingPayment,
    depositMode: details.depositMode,
    depositPercentage: details.depositPercentage,
    depositAmount: details.depositAmount,
    isOnlineBookingEnabled: details.isOnlineBookingEnabled,
  };
}

type UpdateTableServiceBody = CreateTableServiceBody & { idTableService?: unknown };

/**
 * The common part of the two updates of the edit panel: 401 without a valid access token; 400 with
 * one error per wrong field; 404 `service.table_service_not_found` for an `idTableService` that is not one of
 * its table services; 409
 * `resource.version_conflict` when `If-Match` is not the version of the data of the tab (`dataOf`);
 * otherwise `apply` changes the data of its tab and the answer is 204 without a body, with their new
 * version in its `ETag`.
 */
function updateTableService(
  request: HttpRequest<unknown>,
  dataOf: (row: TableServiceRow) => unknown,
  errorsOf: (body: UpdateTableServiceBody) => MockFieldError[],
  apply: (
    details: TableServiceAddItemRequest,
    body: UpdateTableServiceBody,
    row: TableServiceRow,
  ) => void,
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as UpdateTableServiceBody;
  const property = DEMO_PROPERTY;
  const errors = errorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const row = TABLE_SERVICES.find(
    (item) => item.idTableService === body.idTableService && item.propertyId === property.id,
  );
  if (!row?.idTableService) {
    return problem(request, 404, ApiErrorCode.ServiceTableServiceNotFound);
  }
  const conflict = versionConflict(request, dataOf(row));
  if (conflict) {
    return conflict;
  }
  const details = structuredClone(tableDetailsOf(row));
  apply(details, structuredClone(body), row);
  TABLE_SERVICE_DETAILS.set(row.idTableService, details);
  return savedWithVersion(request, dataOf(row));
}

/**
 * `POST /api/catalog/table-services/update-table-service-general` with `TableServiceUpdateGeneralRequest`: names,
 * descriptions and Metti in evidenza; the list shows the new name (language of `Accept-Language`).
 * Errors as the creation.
 */
export const updateTableServiceGeneralMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  const language = request.headers.get('Accept-Language') ?? 'it';
  return updateTableService(
    request,
    tableGeneralInfoOf,
    translationErrors,
    (details, body, row) => {
      details.defaultLanguage = body.defaultLanguage ?? null;
      details.translations = body.translations ?? [];
      details.isHighlighted = body.isHighlighted === true;
      row.serviceName = nameToSave(details.translations, language) ?? row.serviceName;
    },
  );
};

/**
 * `POST /api/catalog/table-services/update-table-service-availability-bookings` with
 * `TableServiceUpdateAvailabilityBookingsRequest`: the Disponibilità e Prenotazioni tab. Errors as
 * the creation (see `tableServiceErrors`).
 */
export const updateTableServiceAvailabilityBookingsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  updateTableService(request, tableAvailabilityBookingsOf, tableServiceErrors, (details, body) => {
    details.availabilities = (body.availabilities ?? []).map((availability) => ({
      ...availability,
      days: availability.days.map(withTimeSlotsInOrder),
    }));
    details.availabilityMode = body.availabilityMode ?? TableServiceAvailabilityMode.Tables;
    details.tableGroups = body.tableGroups ?? [];
    details.totalSeatQuantity = body.totalSeatQuantity ?? null;
    details.averageMealMinutes = body.averageMealMinutes ?? null;
    details.maxBookingPerTimeSlotQuantity = body.maxBookingPerTimeSlotQuantity ?? null;
    details.minSeatPerBookingQuantity = body.minSeatPerBookingQuantity ?? null;
    details.maxSeatPerBookingQuantity = body.maxSeatPerBookingQuantity ?? null;
    details.bookingPayment = body.bookingPayment ?? TableServiceBookingPayment.None;
    details.depositMode = body.depositMode ?? TableServiceDepositMode.Total;
    details.depositPercentage = body.depositPercentage ?? null;
    details.depositAmount = body.depositAmount ?? null;
    details.isOnlineBookingEnabled = body.isOnlineBookingEnabled === true;
  });

/** The first time slot of a day is the one of the form, the others follow; none without the day. */
function withTimeSlotsInOrder(day: TableServiceAvailabilityDay): TableServiceAvailabilityDay {
  if (!day.isEnabled) {
    return { ...day, startTime: null, endTime: null, otherTimeSlots: [] };
  }
  const [first, ...otherTimeSlots] = [
    { startTime: day.startTime, endTime: day.endTime },
    ...day.otherTimeSlots,
  ].sort((one, other) => (one.startTime ?? '').localeCompare(other.startTime ?? ''));
  return { ...day, ...first, otherTimeSlots };
}

/**
 * The choices among the values of their enums; the tables or the seats, as chosen; the quantities in
 * their limits; with a deposit, its amount in euros; the availabilities with their days.
 */
function tableServiceErrors(body: CreateTableServiceBody): MockFieldError[] {
  const errors: MockFieldError[] = [];
  const add = (field: string, code: ApiErrorCode): void => {
    errors.push({ field, code });
  };
  const checkRange = (field: string, value: unknown, from: number, to: number): void => {
    if (value != null && !isBetween(value, from, to)) {
      errors.push({ field, code: ApiErrorCode.ValidationOutOfRange, args: { from, to } });
    }
  };
  if (!isValueOf(TableServiceAvailabilityMode, body.availabilityMode)) {
    add('availabilityMode', ApiErrorCode.ValidationInvalid);
  }
  if (!isValueOf(TableServiceBookingPayment, body.bookingPayment)) {
    add('bookingPayment', ApiErrorCode.ValidationInvalid);
  }
  if (!isValueOf(TableServiceDepositMode, body.depositMode)) {
    add('depositMode', ApiErrorCode.ValidationInvalid);
  }
  const tableGroups = body.tableGroups ?? [];
  if (body.availabilityMode === TableServiceAvailabilityMode.Tables) {
    const seats = tableGroups.map(({ seatPerTableQuantity }) => seatPerTableQuantity);
    if (!tableGroups.length) {
      add('tableGroups', ApiErrorCode.ValidationRequired);
    } else if (
      new Set(seats).size !== seats.length ||
      !tableGroups.every(
        ({ tableQuantity, seatPerTableQuantity }) =>
          isBetween(tableQuantity, 1, MAX_TABLE_QUANTITY) &&
          isBetween(seatPerTableQuantity, 1, MAX_SEAT_PER_TABLE_QUANTITY),
      )
    ) {
      add('tableGroups', ApiErrorCode.ValidationInvalid);
    }
  } else if (body.totalSeatQuantity == null) {
    add('totalSeatQuantity', ApiErrorCode.ValidationRequired);
  }
  checkRange('totalSeatQuantity', body.totalSeatQuantity, 1, MAX_TOTAL_SEAT_QUANTITY);
  checkRange('averageMealMinutes', body.averageMealMinutes, 10, 600);
  checkRange(
    'maxBookingPerTimeSlotQuantity',
    body.maxBookingPerTimeSlotQuantity,
    1,
    MAX_SERVICE_BOOKING_QUANTITY,
  );
  const { minSeatPerBookingQuantity: minSeats, maxSeatPerBookingQuantity: maxSeats } = body;
  if (minSeats != null && minSeats < 1) {
    add('minSeatPerBookingQuantity', ApiErrorCode.ValidationOutOfRange);
  }
  if (maxSeats != null && maxSeats < (minSeats ?? 1)) {
    add('maxSeatPerBookingQuantity', ApiErrorCode.ValidationOutOfRange);
  }
  if ((body.availabilities?.length ?? 0) > MAX_AVAILABILITY_QUANTITY) {
    add('availabilities', ApiErrorCode.ValidationInvalid);
  }
  if (body.bookingPayment === TableServiceBookingPayment.Deposit) {
    if (body.depositPercentage != null) {
      add('depositPercentage', ApiErrorCode.ValidationTableDepositPercentageNotAllowed);
    }
    if (body.depositAmount == null) {
      add('depositAmount', ApiErrorCode.ValidationRequired);
    } else if (body.depositAmount <= 0) {
      add('depositAmount', ApiErrorCode.ValidationOutOfRange);
    }
  }
  (body.availabilities ?? []).forEach(({ dateFrom, dateTo, days }, index) => {
    const at = `availabilities[${index}]`;
    if (!dateFrom) {
      add(`${at}.dateFrom`, ApiErrorCode.ValidationRequired);
    }
    if (!dateTo) {
      add(`${at}.dateTo`, ApiErrorCode.ValidationRequired);
    } else if (dateFrom && dateTo < dateFrom) {
      add(`${at}.dateTo`, ApiErrorCode.ValidationEndBeforeStart);
    }
    const enabled = days.filter(({ isEnabled }) => isEnabled);
    const daysOfWeek = days.map(({ dayOfWeek }) => dayOfWeek);
    if (!enabled.length) {
      add(`${at}.days`, ApiErrorCode.ValidationRequired);
    } else if (
      new Set(daysOfWeek).size !== daysOfWeek.length ||
      !daysOfWeek.every((day) => isBetween(day, 1, DAYS_OF_WEEK.length)) ||
      enabled.some(({ otherTimeSlots }) => otherTimeSlots.length >= MAX_DAY_TIME_SLOT_QUANTITY) ||
      !enabled
        .flatMap((day) => [day, ...day.otherTimeSlots])
        .every(({ startTime, endTime }) => startTime && endTime && endTime > startTime)
    ) {
      add(`${at}.days`, ApiErrorCode.ValidationInvalid);
    }
  });
  return errors;
}

/** A whole number from `from` to `to`. */
function isBetween(value: unknown, from: number, to: number): boolean {
  return Number.isInteger(value) && (value as number) >= from && (value as number) <= to;
}

function isValueOf(choices: Record<string, string>, value: unknown): boolean {
  return Object.values(choices).some((choice) => choice === value);
}
