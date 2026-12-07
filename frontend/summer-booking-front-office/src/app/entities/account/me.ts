import { NotificationSoundScope } from '../enums/notification-sound-scope';

/** The subscription of the property of the signed-in user. */
export class SubscriptionSummary {
  licensePlanCode: string | null = null;
  /** The name of the plan, in the language of the request. */
  licensePlanLabel: string | null = null;
  monthsToExpiry: number | null = null;
}

/** `GET /api/identity/me`: the signed-in user, read when the session opens and kept in memory. */
export class Me {
  email: string | null = null;
  username: string | null = null;
  firstName: string | null = null;
  lastName: string | null = null;
  /** Without `+`. */
  phoneCountryCode: string | null = null;
  phone: string | null = null;
  emailIsContact = false;
  phoneIsContact = false;
  language: string | null = null;
  permissions: string[] = [];
  notificationSounds: NotificationSoundScope[] = [];
  dateBarShown = true;
  futureOccupationDateHidden = false;
  /** Two-step verification of this account, not of the whole property. */
  accountTwoFactorEnabled = false;
  newsSectionEnabled = false;
  /** Null when the property has no subscription. */
  subscription: SubscriptionSummary | null = null;
  version: string | null = null;
}
