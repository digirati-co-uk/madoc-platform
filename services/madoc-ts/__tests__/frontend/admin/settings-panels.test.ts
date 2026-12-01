import type { ConfigResponse } from '../../../src/types/schemas/config-response';
import type { ProjectConfiguration } from '../../../src/types/schemas/project-configuration';
import { configurationLayers } from '../../../src/utility/configuration-layers';
import { settingInheritance } from '../../../src/frontend/admin/pages/settings/setting-inheritance';
import { getSettingsPage, SETTINGS_PAGES } from '../../../src/frontend/admin/pages/settings/settings-model';
import { isSettingsChildPage, settingsChildLinks } from '../../../src/frontend/admin/pages/settings/settings-children';
import {
  buildSettingsSearchIndex,
  settingsSearchHref,
} from '../../../src/frontend/admin/pages/settings/settings-search';

test('an explicitly saved value that matches the site is distinguishable from inheritance without an override label', () => {
  expect(settingInheritance(false, 'when-open', 'when-open', false)).toMatchObject({
    stored: false,
    overridden: false,
  });
  expect(settingInheritance(true, 'when-open', 'when-open', false)).toMatchObject({
    stored: true,
    overridden: false,
  });
  expect(settingInheritance(true, 'always', 'when-open', false)).toMatchObject({
    stored: true,
    overridden: true,
  });
});

test('layers merge site and project values without marking inherited siblings as project values', async () => {
  const site = 'urn:madoc:site:1';
  const project = 'urn:madoc:project:2';
  const siteValues = {
    modelPageOptions: { disableSaveForLater: true, disablePreview: true },
    modelPageShowAnnotations: 'when-open',
  } satisfies Partial<ProjectConfiguration>;
  const projectValues = {
    modelPageOptions: { disableSaveForLater: false },
    modelPageShowAnnotations: 'when-open',
  } satisfies Partial<ProjectConfiguration>;
  const lookup = async (scope: string[]) =>
    ({
      config: [
        {
          id: scope.join(':'),
          scope_key: scope.join(':'),
          version_id: scope.length,
          scope,
          config_object: scope.length === 2 ? projectValues : siteValues,
        },
      ],
      query: { identifier: null, context: scope, service: 'madoc', scope_key: null, at_time: null },
    }) satisfies ConfigResponse<Partial<ProjectConfiguration>>;

  const result = await configurationLayers(lookup, [site, project]);
  expect(result.overrides).toEqual(projectValues);
  expect(result.inherited).toMatchObject(siteValues);
  expect(result.effective.modelPageOptions).toEqual({ disableSaveForLater: false, disablePreview: true });

  const inherited = await configurationLayers(() => lookup([site]), [site, project]);
  expect(inherited.exact).toBeUndefined();
  expect(inherited.overrides).toEqual({});
  expect(inherited.effective).toMatchObject(siteValues);
});

test('annotation styles and its editors belong to the Content settings menu', () => {
  const content = getSettingsPage('content')!;
  expect(settingsChildLinks(content)).toContainEqual(
    expect.objectContaining({
      href: '/site/annotation-styles',
      menuLabel: 'Annotation styles',
    })
  );
  expect(isSettingsChildPage('/site/annotation-styles/3')).toBe(true);
  expect(isSettingsChildPage('/site/annotation-styles-other')).toBe(false);
  const result = buildSettingsSearchIndex(SETTINGS_PAGES).find(entry => entry.label === 'Edit annotation styles');
  expect(result && settingsSearchHref('/settings', result)).toBe('/site/annotation-styles');
});
