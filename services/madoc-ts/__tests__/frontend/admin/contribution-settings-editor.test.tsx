/** @jest-environment jsdom */
import React, { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ContributionSettings,
  ContributionSettingsRef,
} from '../../../src/frontend/admin/features/contribution-settings/ContributionSettings';
import { contributionSettingsLocks } from '../../../src/frontend/admin/utility/configuration-locks';
import { ProjectConfigContributions } from '../../../src/frontend/shared/configuration/site-config';
import { migrateConfig } from '../../../src/utility/config-migrations';
import config from '../../../config.json';
import type { ProjectConfiguration } from '../../../src/types/schemas/project-configuration';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (value: string) => value }) }));

test('shows the locked claim value and preserves placement while draft saving is hidden', () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const ref = createRef<ContributionSettingsRef>();
  const settings = migrateConfig.version1to2({
    ...config.defaultSiteConfiguration,
    claimGranularity: 'manifest',
    modelPageOptions: {
      ...config.defaultSiteConfiguration.modelPageOptions,
      disablePreview: false,
      disableSaveForLater: false,
      showSaveForLaterAlongsideSubmit: true,
    },
  } as ProjectConfiguration);
  const inputFor = (name: string) =>
    Array.from(container.querySelectorAll('label')).find(label => label.textContent?.trim().startsWith(name))?.control;
  try {
    act(() =>
      root.render(
        <ContributionSettings
          ref={ref}
          configuration={settings}
          template={ProjectConfigContributions}
          locks={contributionSettingsLocks(['claimGranularity'])}
        />
      )
    );

    const granularity = inputFor('Claim granularity') as HTMLSelectElement;
    expect(granularity.disabled).toBe(true);
    expect(granularity.value).toBe('manifest');
    const saving = inputFor('Show Save for later') as HTMLInputElement;
    expect(saving.checked).toBe(true);
    expect((inputFor('Also show Save for later beside Submit') as HTMLInputElement).checked).toBe(true);

    act(() => saving.click());
    expect(inputFor('Also show Save for later beside Submit')).toBeUndefined();
    expect(ref.current?.getData()).toEqual({ modelPageOptions: { disableSaveForLater: true } });

    act(() => saving.click());
    expect((inputFor('Also show Save for later beside Submit') as HTMLInputElement).checked).toBe(true);
    expect(ref.current?.getData()).toEqual({ modelPageOptions: { disableSaveForLater: false } });
  } finally {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
