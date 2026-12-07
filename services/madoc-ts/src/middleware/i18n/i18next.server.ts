import i18next from 'i18next';
import * as path from 'path';
import { TRANSLATIONS_PATH } from '../../paths';
import { CaptureModelLocaleLoader, LanguageCache } from '../../utility/language-cache';

export async function createBackend(
  language = 'en',
  siteId?: number,
  defaultLocale = 'en',
  loadCaptureModelLocale?: CaptureModelLocaleLoader
) {
  // Keep the locale and site-specific translation store independent across concurrent requests.
  const instance = i18next.createInstance();
  const t = await instance.use(LanguageCache).init({
    fallbackLng: [defaultLocale, 'en'],
    lng: language,
    backend: {
      loadPath: path.join(TRANSLATIONS_PATH, '{{lng}}/{{ns}}.json'),
      addPath: path.join(TRANSLATIONS_PATH, '{{lng}}/{{ns}}.missing.json'),
      siteUrn: siteId ? `urn:madoc:site:${siteId}` : undefined,
      loadCaptureModelLocale,
    },
    ns: 'madoc',
    defaultNS: 'madoc',
    keySeparator: false,
  });

  return [t, instance] as const;
}
