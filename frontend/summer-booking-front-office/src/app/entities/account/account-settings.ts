/** Longest username the backend accepts. */
export const USERNAME_MAX_LENGTH = 100;

/** The fields of the Account popup, from `Me`: one switch for each sound of `notificationSounds`. */
export class AccountSettings {
  username: string | null = null;
  email: string | null = null;
  emailIsContact = false;
  phone: string | null = null;
  phoneIsContact = false;
  managementBookingSound = false;
  onlineBookingSound = false;
  managementServiceBookingSound = false;
  onlineServiceBookingSound = false;
  dateBarShown = false;
  futureOccupationDateHidden = false;
  accountTwoFactorEnabled = false;
  newsSectionEnabled = false;
}
