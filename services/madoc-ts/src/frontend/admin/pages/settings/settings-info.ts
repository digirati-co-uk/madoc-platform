import { SETTINGS_HELP } from './settings-help';

export interface SettingsInfo {
  /** A short, plain-language explanation of what the setting does. */
  overview: string;
  /** Extra detail for people who need it. Shown under "Technical details". */
  technical?: {
    description?: string;
    /** Known limits and surprises. */
    caveats?: readonly string[];
  };
}

/** Key for information about a whole group rather than a single field. No group information exists yet. */
export const groupInfoKey = (groupId: string) => `group:${groupId}`;

/**
 * Information shown behind the info icon, keyed by field id (see settings-model.ts).
 * The copy lives in settings-help.ts. A setting without an entry shows no info icon.
 */
export function getSettingsInfo(key: string): SettingsInfo | undefined {
  return Object.hasOwn(SETTINGS_HELP, key) ? SETTINGS_HELP[key] : undefined;
}
