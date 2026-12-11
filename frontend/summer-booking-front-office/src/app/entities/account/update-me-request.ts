import { NotificationSoundScope } from '../enums/notification-sound-scope';

const EMAIL_CODE_MIN_LENGTH = 4;
export const EMAIL_CODE_MAX_LENGTH = 10;
/** Digits only, as the backend wants a code (`VerifyOtpRequestValidator`). */
export const EMAIL_CODE_PATTERN = new RegExp(
  `^[0-9]{${EMAIL_CODE_MIN_LENGTH},${EMAIL_CODE_MAX_LENGTH}}$`,
);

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
  /** Only when the email or the mobile number changes or the two-factor authentication is turned on or off. */
  currentPassword: string | null = null;
  /** Only with a new email, the code sent to it; null asks for one (`EmailCodeRequired`). */
  emailCode: string | null = null;
}
