/** Longest current password the backend accepts (`ChangePasswordRequestValidator`). */
export const CURRENT_PASSWORD_MAX_LENGTH = 1024;

/** `POST /api/identity/me/password`: both passwords as typed, never trimmed. */
export class ChangePasswordRequest {
  currentPassword: string | null = null;
  newPassword: string | null = null;
}
