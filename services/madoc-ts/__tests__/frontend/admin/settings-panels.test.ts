import type { ConfigResponse } from '../../../src/types/schemas/config-response';
import type { ProjectConfiguration } from '../../../src/types/schemas/project-configuration';
import { ApiClient } from '../../../src/gateway/api';
import config from '../../../config.json';
import { configurationLayers } from '../../../src/utility/configuration-layers';
import { settingInheritance } from '../../../src/frontend/admin/pages/settings/setting-inheritance';
import {
  fieldBindings,
  getProjectSettingsPages,
  getSettingsPage,
  readField,
  SETTINGS_PAGES,
  writeField,
} from '../../../src/frontend/admin/pages/settings/settings-model';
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

test('project configuration retains runtime defaults when the saved override is sparse', async () => {
  const api = new ApiClient({ gateway: 'http://localhost', withoutExtensions: true });
  const site = 'urn:madoc:site:1';
  const project = 'urn:madoc:project:2';
  const defaults: ProjectConfiguration = {
    ...(config.defaultSiteConfiguration as ProjectConfiguration),
    claimGranularity: 'manifest',
    contributionMode: 'transcription',
    modelPageOptions: { disablePreview: true, disableSaveForLater: true },
  };
  jest.spyOn(api, 'getConfiguration').mockImplementation(async (_service, scope) => ({
    config: scope.length === 2 ? [configRecord(scope, { modelPageOptions: { disableSaveForLater: false } })] : [],
    query: { identifier: null, context: scope, service: 'madoc', scope_key: null, at_time: null },
  }));

  expect(await api.getProjectConfiguration(2, site, defaults)).toEqual({
    ...defaults,
    modelPageOptions: { disablePreview: true, disableSaveForLater: false },
  });
  expect(api.getConfiguration).toHaveBeenCalledWith('madoc', [site, project]);
});

function configRecord(scope: string[], config_object: Partial<ProjectConfiguration>) {
  const key = scope.join('|');
  return { id: key, scope_key: key, version_id: 1, scope, config_object };
}

test('site collection settings override the project baseline without becoming the exact write target', async () => {
  const site = 'urn:madoc:site:1';
  const project = 'urn:madoc:project:2';
  const collection = 'urn:madoc:collection:3';
  const scope = [site, project, collection];
  const siteRecord = configRecord([site], { maxContributionsPerResource: 4 });
  const projectRecord = configRecord([site, project], {
    modelPageOptions: { disablePreview: true, disableSaveForLater: true },
  });
  const collectionRecord = configRecord([site, collection], { modelPageOptions: { disablePreview: false } });
  const exactRecord = configRecord(scope, { modelPageOptions: { disableSaveForLater: false } });
  const records = [siteRecord, projectRecord, collectionRecord];
  const lookup = async (keys: string[]): Promise<ConfigResponse<Partial<ProjectConfiguration>>> => ({
    config: records.filter(record => record.scope.every(key => keys.includes(key))).reverse(),
    query: { identifier: null, context: keys, service: 'madoc', scope_key: null, at_time: null },
  });

  const inherited = await configurationLayers(lookup, scope);
  expect(inherited.exact).toBeUndefined();
  expect(inherited.overrides).toEqual({});
  expect(inherited.layers).toEqual([siteRecord, projectRecord, collectionRecord, undefined]);
  expect(inherited.effective).toEqual({
    maxContributionsPerResource: 4,
    modelPageOptions: { disablePreview: false, disableSaveForLater: true },
  });

  records.push(exactRecord);
  const result = await configurationLayers(lookup, scope);
  expect(result.exact).toBe(exactRecord);
  expect(result.inherited).toEqual(inherited.effective);
  expect(result.effective.modelPageOptions).toEqual({ disablePreview: false, disableSaveForLater: false });
});

test('site and project review panels share a picker and the default-on grouping setting', () => {
  const reviewFields = (pages: typeof SETTINGS_PAGES) =>
    pages.find(page => page.id === 'contributions')!.groups.find(group => group.id === 'review')!.fields!;
  const fields = reviewFields(SETTINGS_PAGES);
  const pool = fields.find(field => field.id === 'review.pool')!;
  const grouping = fields.find(field => field.id === 'review.groupManifest')!;
  expect(reviewFields(getProjectSettingsPages())).toEqual(fields);
  expect(fieldBindings(pool).map(binding => binding.path)).toEqual(['reviewerPool', 'manuallyAssignedReviewer']);

  const sources = { project: {}, system: {}, details: {}, locale: {} };
  expect(readField(grouping, sources)).toBe(true);
  expect(readField(grouping, { ...sources, project: { keepManifestReviewsTogether: false } })).toBe(false);
  expect(readField(pool, { ...sources, project: { manuallyAssignedReviewer: 21 } })).toEqual({
    manuallyAssignedReviewer: 21,
  });
  expect(writeField(pool, { reviewerPool: [], manuallyAssignedReviewer: null })).toEqual([
    { store: 'project', path: 'reviewerPool', value: [] },
    { store: 'project', path: 'manuallyAssignedReviewer', value: null },
  ]);
});
