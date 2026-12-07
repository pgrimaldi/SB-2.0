import { NotificationSoundScope } from '../enums/notification-sound-scope';

/** `PUT /api/identity/me`: the whole account as read, with the changes of the user, but the password. */
export class UpdateMeRequest {
  username: string | null = null;
  email: string | null = null;
  firstName: string | null = null;
  lastName: string | null = null;
  /** Without `+`. */
  phoneCountryCode: string | null = null;
  phone: string | null = null;
  emailIsContact = false;
  phoneIsContact = false;
  notificationSounds: NotificationSoundScope[] = [];
  dateBarShown = true;
  futureOccupationDateHidden = false;
  accountTwoFactorEnabled = false;
  newsSectionEnabled = false;
  /** Only when the email changes or the two-step verification is turned off. */
  currentPassword: string | null = null;
}
