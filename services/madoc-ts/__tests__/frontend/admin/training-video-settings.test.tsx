/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryCache, ReactQueryCacheProvider } from 'react-query';
import { getProjectSettingsPages } from '../../../src/frontend/admin/pages/settings/settings-model';
import { SettingsDraftsProvider } from '../../../src/frontend/admin/pages/settings/settings-drafts';
import { useSettingsForm, type SettingsForm } from '../../../src/frontend/admin/pages/settings/use-settings-form';
import type { SettingsConfigurationSnapshot } from '../../../src/types/settings-configuration';
import { mergeProjectConfiguration } from '../../../src/utility/merge-project-configuration';

const mockGetSettingsConfiguration = jest.fn<Promise<SettingsConfigurationSnapshot>, []>();
const mockUpdateSettingsConfiguration = jest.fn<Promise<SettingsConfigurationSnapshot>, unknown[]>();
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useApi: () => ({
    getSettingsConfiguration: mockGetSettingsConfiguration,
    updateSettingsConfiguration: mockUpdateSettingsConfiguration,
  }),
}));
jest.mock('../../../src/frontend/shared/hooks/use-api-query', () => ({
  apiHooks: { getProject: () => ({ data: { id: 2 } }), getSiteLocales: () => ({}) },
}));
jest.mock('../../../src/frontend/shared/hooks/use-project-template', () => ({ useProjectTemplate: () => undefined }));
jest.mock('../../../src/frontend/shared/hooks/use-site', () => ({
  useSite: () => ({ id: 1 }),
  useSetSite: () => jest.fn(),
  useSystemConfig: () => undefined,
  useUpdateSystemConfig: () => jest.fn(),
}));
jest.mock('../../../src/frontend/admin/components/AdminMenu', () => ({
  useAdminLayout: () => ({ scrollToTop: jest.fn() }),
}));

test('saves explicit project training values that match the site and restores inheritance per field', async () => {
  const contributions = getProjectSettingsPages().find(page => page.id === 'contributions');
  if (!contributions) throw new Error('Project contributions settings are missing');
  const helpPage = 'trainingVideo.helpPage';
  const prompt = 'trainingVideo.prompt';
  const header = 'trainingVideo.header';
  const inherited = mergeProjectConfiguration({
    trainingVideoPage: '',
    trainingVideoOptions: { showOnContributionPage: false, hideHeaderButton: false },
  });
  const snapshot = (version: string, overrides: SettingsConfigurationSnapshot['overrides']) => ({
    version,
    configuration: mergeProjectConfiguration(inherited, overrides),
    inherited,
    overrides,
  });
  const initial = snapshot('initial', {
    trainingVideoPage: '/help/project',
    trainingVideoOptions: { showOnContributionPage: true, hideHeaderButton: true },
  });
  const saved = snapshot('saved', {
    trainingVideoPage: '',
    trainingVideoOptions: { showOnContributionPage: false, hideHeaderButton: false },
  });
  const reset = snapshot('reset', { trainingVideoOptions: { hideHeaderButton: false } });
  mockGetSettingsConfiguration.mockResolvedValueOnce(saved).mockResolvedValueOnce(reset);
  mockUpdateSettingsConfiguration.mockResolvedValueOnce(saved).mockResolvedValueOnce(reset);

  const root = createRoot(document.createElement('div'));
  const cache = new QueryCache({ defaultConfig: { queries: { staleTime: Infinity } } });
  cache.setQueryData(['admin-settings-configuration', 1, '2'], initial);
  let form!: SettingsForm;
  const Settings = () => {
    form = useSettingsForm(contributions, '2');
    return null;
  };
  const providerProps = {
    queryCache: cache,
    children: (
      <SettingsDraftsProvider>
        <Settings />
      </SettingsDraftsProvider>
    ),
  };

  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  try {
    act(() => root.render(<ReactQueryCacheProvider {...providerProps} />));
    expect(form.values).toMatchObject({ [helpPage]: '/help/project', [prompt]: true, [header]: false });
    act(() => {
      form.setValue(helpPage, '');
      form.setValue(prompt, false);
      form.setValue(header, true);
    });
    await act(async () => form.save());
    expect(mockUpdateSettingsConfiguration).toHaveBeenLastCalledWith(
      { set: saved.overrides, unset: [] },
      'initial',
      '2'
    );
    expect(form.project?.inheritance[helpPage]).toMatchObject({ stored: true, overridden: false });

    act(() => {
      form.project?.resetToSiteDefault(helpPage);
      form.project?.resetToSiteDefault(prompt);
    });
    await act(async () => form.save());
    expect(mockUpdateSettingsConfiguration).toHaveBeenLastCalledWith(
      { set: {}, unset: ['trainingVideoPage', 'trainingVideoOptions.showOnContributionPage'] },
      'saved',
      '2'
    );
    expect(form.project?.inheritance[helpPage].stored).toBe(false);
    expect(form.project?.inheritance[prompt].stored).toBe(false);
    expect(form.project?.inheritance[header].stored).toBe(true);
  } finally {
    act(() => root.unmount());
    cache.clear();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
