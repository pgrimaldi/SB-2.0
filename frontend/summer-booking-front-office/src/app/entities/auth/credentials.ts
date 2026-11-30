export class LoginRequest {
  username: string | null = null;
  password: string | null = null;
  remember = false;
}

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  /** Null for an account without a property (`AuthUserDto.PropertyId`). */
  propertyId: string | null;
}

/** The answer of the sign-in when the account has two-step verification: no session yet. */
export interface TwoFactorRequired {
  twoFactorRequired: true;
  mfaToken: string;
  /** Seconds `mfaToken` is valid for. */
  expiresIn: number;
}

export interface AuthSession {
  accessToken: string;
  /** Seconds the access token is valid for. */
  expiresIn: number;
  user: AuthUser;
}
