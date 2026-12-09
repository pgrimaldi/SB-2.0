import { ChangePasswordRequest } from './change-password-request';

/** The fields of "Reimposta password": the request and the new password typed again. */
export class PasswordChange extends ChangePasswordRequest {
  repeatedPassword: string | null = null;
}
