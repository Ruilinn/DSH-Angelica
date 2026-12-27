import type { DatabaseSync } from 'node:sqlite';
import { currentLocalDay } from './business/time.js';
import { getSetting, setSetting } from './db.js';
import {
  defaultAngelicaProfileProvider,
  normalizeProfileUpdate,
  sanitizeStoredProfile,
  type AngelicaProfile,
  type AngelicaProfileProvider,
} from './profile.js';

export const PROFILE_SETTINGS_KEY = 'profile_basic';

/**
 * Persist the single profile's basic fields as one validated JSON value in
 * app_settings. A future multi-profile implementation can move this behind a
 * per-profile database/provider without changing the HTTP response shape.
 */
export function createDatabaseProfileProvider(
  db: DatabaseSync,
  timeZone: string,
): AngelicaProfileProvider {
  const readActiveProfile = (): AngelicaProfile => {
    const fallback = defaultAngelicaProfileProvider.activeProfile();
    const row = getSetting(db, PROFILE_SETTINGS_KEY);
    let parsed: unknown;
    if (row) {
      try {
        parsed = JSON.parse(row.value) as unknown;
      } catch {
        parsed = undefined;
      }
    }
    return sanitizeStoredProfile(parsed, fallback, currentLocalDay(timeZone));
  };

  return {
    activeProfile: readActiveProfile,
    listProfiles: () => [readActiveProfile()],
    updateActiveProfile(input: unknown): AngelicaProfile {
      const current = readActiveProfile();
      const next = normalizeProfileUpdate(input, current, currentLocalDay(timeZone));
      setSetting(
        db,
        PROFILE_SETTINGS_KEY,
        JSON.stringify({
          displayName: next.displayName,
          sex: next.sex,
          birthDate: next.birthDate,
          bloodType: next.bloodType,
        }),
      );
      return next;
    },
  };
}
