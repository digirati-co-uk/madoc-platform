import i18next from 'i18next';
import HTTP from 'i18next-http-backend';

export async function createBackend(
  slug: string,
  jwt: string | undefined,
  languages: string[],
  defaultLocale: string,
  language: string
) {
  const t = await i18next.use(HTTP).init({
    fallbackLng: [defaultLocale, 'en'],
    lng: language,
    ns: ['madoc', 'capture-models'],
    defaultNS: 'madoc',
    supportedLngs: [...new Set([...languages, language, defaultLocale, 'en'])],
    saveMissing: process.env.NODE_ENV !== 'production',
    keySeparator: false,
    backend: {
      allowMultiLoading: false,
      crossDomain: false,
      loadPath: `/s/${slug}/madoc/api/locales/{{lng}}/{{ns}}`,
      addPath: `/s/${slug}/madoc/api/locales/{{lng}}/{{ns}}`,
      customHeaders: jwt
        ? {
            Accept: 'application/json',
            Authorization: `Bearer ${jwt}`,
          }
        : {
            Accept: 'application/json',
          },
    },
  });

  return [t, i18next] as const;
}
