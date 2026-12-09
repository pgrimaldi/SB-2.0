/** The answer of `PUT /api/identity/me` for a new email without its code: nothing saved, a code was sent to it. */
export interface EmailCodeRequired {
  emailCodeRequired: true;
  /** Seconds the code is valid for. */
  expiresIn: number;
}
