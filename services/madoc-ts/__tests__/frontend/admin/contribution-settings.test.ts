import {
  ProjectConfigContributions,
  ProjectConfigContributionsTabular,
} from '../../../src/frontend/shared/configuration/site-config';
import { contributionSettingsGroups } from '../../../src/frontend/admin/features/contribution-settings/contribution-fields';
import {
  contributionSettingsLocks,
  isSettingLocked,
  omitLockedSettings,
} from '../../../src/frontend/admin/utility/configuration-locks';
import { migrateConfig } from '../../../src/utility/config-migrations';
import config from '../../../config.json';
import type { ProjectConfiguration } from '../../../src/types/schemas/project-configuration';

test.each([ProjectConfigContributions, ProjectConfigContributionsTabular])(
  'groups every existing field once and starts with mode and claim granularity',
  template => {
    const groups = contributionSettingsGroups(template);
    expect(groups[0].fields.map(field => field.path)).toEqual(['contributionMode', 'claimGranularity']);
    const paths = groups.flatMap(group => group.fields.map(field => field.path));
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(
      expect.arrayContaining([
        'modelPageShowAnnotations',
        'modelPageShowDocument',
        'canvasPageShowAnnotations',
        'canvasPageShowDocument',
      ])
    );
    for (const [path, field] of Object.entries(template)) {
      if (field.type === 'checkbox-list-field') {
        for (const option of field.options) expect(paths).toContain(`${path}.${option.value}`);
      } else {
        expect(paths).toContain(path);
      }
    }
  }
);

test('only shows the placement option in the standard editor with draft saving and preview enabled', () => {
  const fields = contributionSettingsGroups(ProjectConfigContributions).flatMap(group => group.fields);
  const placement = fields.find(field => field.path === 'submissionOptions.showSaveForLaterAlongsideSubmit');
  expect(placement?.visibleWhen?.(() => false)).toBe(true);
  expect(placement?.visibleWhen?.(path => path === 'modelPageOptions.disableSaveForLater')).toBe(false);
  expect(placement?.visibleWhen?.(path => path === 'submissionOptions.disablePreview')).toBe(false);
  expect(contributionSettingsGroups(ProjectConfigContributionsTabular).flatMap(group => group.fields)).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ path: placement?.path })])
  );
});

test('protects migrated nested locks without losing editable siblings', () => {
  const locks = contributionSettingsLocks([
    'randomlyAssignCanvas',
    'modelPageOptions.disableSaveForLater',
    'allowCanvasNavigation',
  ]);
  expect(isSettingLocked('assigningCanvas.randomlyAssignCanvas', locks)).toBe(true);
  expect(isSettingLocked('modelPageOptions.disableSaveForLater', locks)).toBe(true);
  expect(
    omitLockedSettings(
      {
        assigningCanvas: { randomlyAssignCanvas: false, priorityRandomness: true },
        modelPageOptions: { disableSaveForLater: true, enableRotation: false },
        navigation: null,
      },
      locks
    )
  ).toEqual({
    assigningCanvas: { priorityRandomness: true },
    modelPageOptions: { enableRotation: false },
  });
});

test('a hidden draft placement preference survives a round trip', () => {
  const original = config.defaultSiteConfiguration as ProjectConfiguration;
  const updated = migrateConfig.version2to1(
    migrateConfig.version1to2({
      ...original,
      modelPageOptions: {
        ...original.modelPageOptions,
        disableSaveForLater: true,
        showSaveForLaterAlongsideSubmit: true,
      },
    })
  );
  expect(updated.modelPageOptions).toMatchObject({ disableSaveForLater: true, showSaveForLaterAlongsideSubmit: true });
});
