/** @jest-environment jsdom */
import i18next from 'i18next';
import { act, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { LanguagesControl, LanguageValue } from '../../../src/frontend/admin/pages/settings/LanguagesControl';
import { getSettingsPage, writeField } from '../../../src/frontend/admin/pages/settings/settings-model';
import { SiteProvider } from '../../../src/frontend/shared/hooks/use-site';
import { LanguageSwitcher } from '../../../src/frontend/shared/navigation/LanguageSwitcher';
import { LanguageEditorModal } from '../../../src/frontend/shared/page-blocks/block-language-editor';
import { resolveDisplayLocale } from '../../../src/middleware/i18n/resolve-display-locale';
import type { SiteBlock } from '../../../src/types/schemas/site-page';

const mockUpdateBlock = jest.fn(async (id: number) => ({ id }));
jest.mock('react-router-dom', () => ({}));
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useApi: () => ({ pageBlocks: { updateBlock: mockUpdateBlock } }),
}));

const languageOptions = [
  { code: 'en', label: 'English' },
  { code: 'nl', label: 'Dutch' },
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  root = createRoot(container);
  mockUpdateBlock.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
});

async function translations(language: string) {
  const instance = i18next.createInstance();
  await instance.init({ lng: language, fallbackLng: 'en', resources: { en: { translation: {} } } });
  return instance;
}

test('saves a single interface language or an empty list without changing the content languages', async () => {
  const languageField = getSettingsPage('general')
    ?.groups.flatMap(group => group.fields || [])
    .find(field => field.kind === 'languages');
  if (!languageField) throw new Error('The site language field is missing');

  const onChange = jest.fn();
  const Settings = () => {
    const [value, setValue] = useState<LanguageValue>({ display: ['nl'], content: ['en'] });
    return (
      <LanguagesControl
        value={value}
        languageOptions={languageOptions}
        onChange={next => {
          setValue(next);
          onChange(writeField(languageField, next));
        }}
      />
    );
  };

  const instance = await translations('en');
  act(() =>
    root.render(
      <I18nextProvider i18n={instance}>
        <Settings />
      </I18nextProvider>
    )
  );

  const [display, content] = Array.from(container.querySelectorAll('section'));
  expect(display.textContent).toContain('DutchDefault');
  expect(content.querySelector<HTMLButtonElement>('button[aria-label="Remove English"]')?.disabled).toBe(true);
  act(() => display.querySelector<HTMLButtonElement>('button[aria-label="Remove Dutch"]')?.click());
  expect(display.textContent).toContain('The interface uses English by default.');
  expect(onChange).toHaveBeenLastCalledWith([
    { store: 'locale', path: 'displayLanguages', value: [] },
    { store: 'locale', path: 'contentLanguages', value: ['en'] },
  ]);

  const addDutch = Array.from(display.querySelectorAll('button')).find(button =>
    button.textContent?.includes('+ Dutch')
  );
  act(() => addDutch?.click());
  expect(onChange).toHaveBeenLastCalledWith([
    { store: 'locale', path: 'displayLanguages', value: ['nl'] },
    { store: 'locale', path: 'contentLanguages', value: ['en'] },
  ]);
});

test.each([
  { displayLanguages: ['nl'], expected: 'nl' },
  { displayLanguages: [], expected: 'en' },
])(
  'leaves new blocks untagged and preselects $expected when tagging is enabled',
  async ({ displayLanguages, expected }) => {
    const block: SiteBlock = { id: 1, type: 'heading-1', name: 'Heading', static_data: {}, lazy: false };
    const instance = await translations(resolveDisplayLocale({ defaultLanguage: 'en', displayLanguages }, 'en'));
    const siteConfig = {
      enableRegistrations: true,
      registeredUserTranscriber: true,
      emailActivation: false,
      enableNotifications: false,
      autoPublishImport: false,
    };
    const siteContext: NonNullable<React.ComponentProps<typeof SiteProvider>['value']> = {
      site: { id: 1, slug: 'example', title: 'Example', is_public: true, created: new Date(0), config: siteConfig },
      systemConfig: {
        ...siteConfig,
        installationTitle: 'Madoc',
        defaultSite: null,
        builtInUserProfile: {},
        userProfileModel: '',
      },
      navigationOptions: {},
      defaultLocale: 'en',
      displayLanguages: languageOptions.filter(option => displayLanguages.includes(option.code)),
      contentLanguages: [languageOptions[0]],
      supportedLocales: languageOptions,
      setSite: jest.fn(),
    };
    act(() =>
      root.render(
        <I18nextProvider i18n={instance}>
          <SiteProvider value={siteContext}>
            <LanguageSwitcher />
            <LanguageEditorModal block={block} close={jest.fn()} />
          </SiteProvider>
        </I18nextProvider>
      )
    );

    expect(container.querySelector('[aria-haspopup]')).toBeNull();
    expect(container.querySelector('input[type="radio"]')).toBeNull();
    await act(async () => container.querySelector('button')?.click());
    expect(mockUpdateBlock).toHaveBeenLastCalledWith(1, { ...block, i18n: undefined });

    act(() => container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click());
    expect(container.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value).toBe(expected);
    await act(async () => container.querySelector('button')?.click());
    expect(mockUpdateBlock).toHaveBeenLastCalledWith(1, {
      ...block,
      i18n: { languages: [expected], fallback: false, sortKey: 'heading-1-1' },
    });
  }
);
