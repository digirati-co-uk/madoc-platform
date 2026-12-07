/** @jest-environment node */
import cache from 'memory-cache';
import { createBackend } from '../../src/middleware/i18n/i18next.server';
import { resolveDisplayLocale } from '../../src/middleware/i18n/resolve-display-locale';

jest.mock('../../src/paths', () => ({
  ...jest.requireActual('../../src/paths'),
  TRANSLATIONS_PATH: require('node:path').resolve(__dirname, '../../translations'),
}));

afterEach(() => cache.clear());

const dutchOnly = { defaultLanguage: 'en', displayLanguages: ['nl'] };
const bilingual = { defaultLanguage: 'en', displayLanguages: ['en', 'nl'] };

test('uses the only enabled language for both first-time visitors and stale English preferences', () => {
  expect(resolveDisplayLocale(dutchOnly)).toBe('nl');
  expect(resolveDisplayLocale(dutchOnly, 'en', 'en')).toBe('nl');
});

test('uses the configured default when there are no selectable languages', () => {
  expect(resolveDisplayLocale({ defaultLanguage: 'cy', displayLanguages: [] }, 'en')).toBe('cy');
  expect(resolveDisplayLocale({})).toBe('en');
});

test('respects enabled preferences, choosing the explicit request before the cookie', () => {
  expect(resolveDisplayLocale(bilingual)).toBe('en');
  expect(resolveDisplayLocale(bilingual, undefined, 'nl')).toBe('nl');
  expect(resolveDisplayLocale(bilingual, 'en', 'nl')).toBe('en');
  expect(resolveDisplayLocale(bilingual, 'cy', 'nl')).toBe('nl');
});

test('normalizes regional preferences and rejects malformed preferences', () => {
  expect(resolveDisplayLocale(bilingual, 'nl-NL')).toBe('nl');
  expect(resolveDisplayLocale(bilingual, ['nl'], '../nl')).toBe('en');
  expect(resolveDisplayLocale({ displayLanguages: ['nl-BE', 'en'] }, 'NL-be')).toBe('nl-BE');
});

test('keeps translations independent between simultaneous requests', async () => {
  const [[tDutch, dutch], [tEnglish, english]] = await Promise.all([
    createBackend(resolveDisplayLocale(dutchOnly)),
    createBackend(resolveDisplayLocale(bilingual)),
  ]);

  expect(dutch.language).toBe('nl');
  expect(english.language).toBe('en');
  expect(tDutch('Language')).toBe('Taal');
  expect(tEnglish('Language')).toBe('Language');
});

test('server render resolves capture strings from the current site bundle on each new request', async () => {
  const label = 'Accession leaf reference';
  let savedContent: Record<string, string> = {};
  const loadCaptureModelLocale = jest.fn(async (language: string) => (language === 'nl' ? savedContent : {}));

  const renderTranslation = async () => {
    const [, instance] = await createBackend('nl', 170, 'en', loadCaptureModelLocale);
    await instance.loadNamespaces('capture-models');
    return instance.getFixedT(null, 'capture-models')(label);
  };

  expect(await renderTranslation()).toBe(label);
  savedContent = { [label]: 'Aanwinstenbladverwijzing' };
  expect(await renderTranslation()).toBe(savedContent[label]);
  expect(loadCaptureModelLocale).toHaveBeenCalledWith('nl');
});
