type DisplayLocaleConfiguration = {
  defaultLanguage?: string;
  displayLanguages?: string[];
};

export function resolveDisplayLocale(
  { defaultLanguage, displayLanguages }: DisplayLocaleConfiguration,
  ...preferences: unknown[]
): string {
  const configuredDefault = defaultLanguage || 'en';
  const enabled = displayLanguages?.length ? displayLanguages : [configuredDefault];

  for (const preference of [...preferences, configuredDefault]) {
    if (typeof preference !== 'string') continue;

    const requested = preference.toLowerCase();
    const match = enabled.find(code => code.toLowerCase() === requested);
    if (match) return match;

    // Older preferences may include a region even when the site enables the base language.
    const base = requested.split('-')[0];
    const baseMatch = enabled.find(code => code.toLowerCase() === base);
    if (baseMatch) return baseMatch;
  }

  return enabled[0];
}
