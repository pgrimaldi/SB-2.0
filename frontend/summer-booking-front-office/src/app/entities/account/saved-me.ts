import { AuthSession } from '../auth/credentials';
import { Me } from './me';

/**
 * The answer of `PUT /api/identity/me`: the user as saved and, after a new email or the two-factor
 * authentication turned on or off, the new session of this browser (every other one is closed).
 */
export interface SavedMe extends Me {
  session?: AuthSession | null;
}
