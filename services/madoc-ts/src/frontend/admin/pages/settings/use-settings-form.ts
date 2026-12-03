import { mergeProjectConfiguration } from '../../../../utility/merge-project-configuration';
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { migrateConfig } from '../../../../utility/config-migrations';
import type { ProjectConfigurationNEW } from '../../../../types/schemas/project-configuration';
import type { ProjectConfiguration } from '../../../../types/schemas/project-configuration';
import { contributionSettingsLocks, isSettingLocked } from '../../utility/configuration-locks';
import { sameSettingValue, settingInheritance } from './setting-inheritance';
import { useSettingsDraft } from './settings-drafts';
import { persistedProjectSetting } from './project-settings-paths';
import { useAdminLayout } from '../../components/AdminMenu';
import { useProjectTemplate } from '../../../shared/hooks/use-project-template';
import { useApi } from '../../../shared/hooks/use-api';
import { apiHooks } from '../../../shared/hooks/use-api-query';
import { useSetSite, useSite, useSystemConfig, useUpdateSystemConfig } from '../../../shared/hooks/use-site';
import {
  fieldBindings,
  SETTINGS_PAGES,
  getValueAtPath,
  readField,
  setValueAtPath,
  SettingsField,
  SettingsPageDefinition,
  SettingsSources,
  SettingsStore,
  SettingsValues,
  writeField,
} from './settings-model';

function pageFields(page: SettingsPageDefinition): SettingsField[] {
  return page.groups.flatMap(group => group.fields || []);
}

const projectFields = SETTINGS_PAGES.flatMap(pageFields).filter(field =>
  fieldBindings(field).every(binding => binding.store === 'project')
);
const systemFields = SETTINGS_PAGES.flatMap(pageFields).filter(field =>
  fieldBindings(field).every(binding => binding.store === 'system')
);

const TABULAR_TEMPLATE_NAME = 'tabular-project';

function isTabularProject(project: { template?: string; template_config?: unknown } | undefined) {
  const hasTabularTemplateConfig =
    !!project?.template_config && typeof project.template_config === 'object' && 'tabular' in project.template_config;
  return project?.template === TABULAR_TEMPLATE_NAME || hasTabularTemplateConfig;
}

/** How a project setting relates to the site default. */
export interface SettingInheritance {
  overridden: boolean;
  stored: boolean;
  /** The value the site default gives this setting, as displayed. */
  inherited: unknown;
  /** The project template fixes this setting. */
  locked: boolean;
}

export interface SettingsForm {
  loading: boolean;
  /** Values as displayed, with unsaved edits applied. */
  values: SettingsValues;
  /** Values as last saved, without unsaved edits. */
  savedValues: SettingsValues;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error?: string;
  setValue: (id: string, value: unknown) => void;
  importSystemConfiguration: (config: object) => void;
  systemConfiguration: Record<string, unknown>;
  save: () => Promise<void>;
  discard: () => void;
  languageOptions: Array<{ code: string; label: string }>;
  importProjectConfiguration: (config: object) => void;
  projectConfiguration?: ProjectConfigurationNEW;
  refresh: () => void;
  /** Only set when editing a project. */
  project?: {
    inheritance: Record<string, SettingInheritance>;
    resetToSiteDefault: (id: string) => void;
    tabular: boolean;
    frozen: boolean;
  };
}

/** Edit the settings on a page for the site, or for one project when `projectId` is given. */
export function useSettingsForm(page: SettingsPageDefinition, projectId?: string): SettingsForm {
  const api = useApi();
  const { scrollToTop } = useAdminLayout();
  const site = useSite();
  const systemConfig = useSystemConfig();
  const updateSystemConfig = useUpdateSystemConfig();
  const setSite = useSetSite();
  const fields = useMemo(() => pageFields(page), [page]);
  const needsProject =
    fields.some(field => 'binding' in field && field.binding.store === 'project') ||
    fields.some(field => field.kind === 'choice');
  const needsLocale = fields.some(field => field.kind === 'languages');

  const snapshot = useQuery(
    ['admin-settings-configuration', site.id, projectId],
    () => api.getSettingsConfiguration(projectId),
    { enabled: !!projectId || needsProject, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false }
  );
  const projectDetails = apiHooks.getProject(() => (projectId ? [projectId] : undefined), {
    refetchOnWindowFocus: false,
  });
  const projectTemplate = useProjectTemplate(projectDetails.data?.template);
  const tabular = isTabularProject(projectDetails.data);
  const editableProjectFields = useMemo(
    () => projectFields.filter(field => !projectId || !(tabular ? field.standardOnly : field.tabularOnly)),
    [projectId, tabular]
  );
  const editableFields = useMemo(
    () => [...new Set([...fields, ...editableProjectFields, ...(projectId ? [] : systemFields)])],
    [fields, editableProjectFields, projectId]
  );
  const locales = apiHooks.getSiteLocales(() => (needsLocale ? [] : undefined), { refetchOnWindowFocus: false });

  const { draft: settingsDraft, updateDraft } = useSettingsDraft(site.id, page.id, projectId);
  const { values: draft, resets, saving, version } = settingsDraft;
  const snapshotVersion = snapshot.data?.version;
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();

  const projectV2 = useMemo<ProjectConfigurationNEW | null>(() => {
    const configuration = snapshot.data?.configuration;
    if (!configuration) return null;
    const defaults = projectId && tabular ? projectTemplate?.configuration?.defaults : undefined;
    const effective = defaults ? mergeProjectConfiguration(defaults, configuration) : configuration;
    const { _source, ...rest } = migrateConfig.version1to2(effective);
    return rest;
  }, [snapshot.data, projectId, tabular, projectTemplate]);

  const inheritedV2 = useMemo(
    () => snapshot.data && migrateConfig.version1to2(snapshot.data.inherited),
    [snapshot.data]
  );

  const sources = useMemo<SettingsSources>(
    () => ({
      details: {
        title: site.title,
        summary: site.summary || '',
        slug: site.slug,
        is_public: !!site.is_public,
      },
      system: { ...(systemConfig || {}), ...(site.config || {}) },
      project: (projectV2 || {}) as Record<string, unknown>,
      locale: {
        displayLanguages: locales.data?.displayLanguages || [],
        contentLanguages: locales.data?.contentLanguages || [],
      },
    }),
    [site, systemConfig, projectV2, locales.data]
  );

  const savedValues = useMemo(() => {
    const result: SettingsValues = {};
    for (const field of editableFields) result[field.id] = readField(field, sources);
    return result;
  }, [editableFields, sources]);

  const values = useMemo(() => ({ ...savedValues, ...draft }), [savedValues, draft]);
  const dirty = Object.keys(draft).length > 0 || resets.length > 0;
  const loading =
    (needsProject && !projectV2 && !snapshot.isError) ||
    (needsLocale && !locales.data && !locales.isError) ||
    (!!projectId && !projectDetails.data && !projectDetails.isError);

  const immutable = projectTemplate?.configuration?.immutable;
  const locked = useMemo(() => {
    const result = new Set<string>();
    if (!projectId || !immutable?.length) return result;
    const locks = contributionSettingsLocks(immutable);
    for (const field of editableFields) {
      const isLocked = fieldBindings(field).some(
        binding => isSettingLocked(binding.path, locks) || isSettingLocked(persistedProjectSetting(binding.path), locks)
      );
      if (isLocked) result.add(field.id);
    }
    return result;
  }, [projectId, immutable, editableFields]);

  const inheritedValues = useMemo(() => {
    const result: SettingsValues = {};
    if (!projectId) return result;
    const inheritedSources = { ...sources, project: (inheritedV2 || {}) as Record<string, unknown> };
    for (const field of editableProjectFields) result[field.id] = readField(field, inheritedSources);
    return result;
  }, [projectId, sources, inheritedV2, editableProjectFields]);

  const storedFields = useMemo(() => {
    const overrides = snapshot.data?.overrides || {};
    return new Set(
      editableProjectFields
        .filter(field =>
          fieldBindings(field).some(
            binding =>
              binding.store === 'project' &&
              getValueAtPath(overrides, persistedProjectSetting(binding.path)) !== undefined
          )
        )
        .map(field => field.id)
    );
  }, [editableProjectFields, snapshot.data]);

  const explicitOverrides = useMemo(
    () => new Set(editableProjectFields.filter(field => field.explicitOverride).map(field => field.id)),
    [editableProjectFields]
  );
  const setValue = useCallback(
    (id: string, value: unknown, reset = false) => {
      if (locked.has(id)) return;
      setSaved(false);
      const useDefault =
        !!projectId && storedFields.has(id) &&
        (reset || (!explicitOverrides.has(id) && sameSettingValue(value, inheritedValues[id])));
      updateDraft(current => {
        const values = { ...current.values, [id]: value };
        if ((reset || sameSettingValue(savedValues[id], value)) && !useDefault) delete values[id];
        const resets = current.resets.filter(reset => reset !== id);
        if (useDefault) resets.push(id);
        // Keep the snapshot that the edit was based on when returning to this page.
        return { ...current, values, resets, version: current.version ?? snapshotVersion };
      });
    },
    [locked, savedValues, projectId, storedFields, inheritedValues, snapshotVersion, updateDraft, explicitOverrides]
  );

  function importFields(imported: object, editable: SettingsField[], store: 'project' | 'system') {
    const importedSources = { ...sources, [store]: imported };
    for (const field of editable) {
      if (locked.has(field.id)) continue;
      const hasValue = fieldBindings(field).some(binding => getValueAtPath(imported, binding.path) !== undefined);
      const value = readField(field, importedSources);
      if (hasValue && !sameSettingValue(savedValues[field.id], value)) setValue(field.id, value);
    }
  }

  function discard() {
    updateDraft(() => ({ values: {}, resets: [], saving: false }));
    setError(undefined);
    void snapshot.refetch();
  }

  const save = async () => {
    if (saving || !dirty || snapshot.isError || projectDetails.isError || locales.isError) return;
    updateDraft(current => ({ ...current, saving: true }));
    setError(undefined);
    try {
      const writes: Record<SettingsStore, Array<{ path: string; value: unknown }>> = {
        details: [],
        system: [],
        project: [],
        locale: [],
      };
      const remove: string[] = [];
      for (const field of editableFields) {
        if (locked.has(field.id)) continue;
        if (resets.includes(field.id)) {
          remove.push(
            ...fieldBindings(field)
              .filter(binding => binding.store === 'project')
              .map(binding => persistedProjectSetting(binding.path))
          );
        } else if (Object.hasOwn(draft, field.id)) {
          for (const write of writeField(field, draft[field.id])) writes[write.store].push(write);
        }
      }

      if (writes.project.length || remove.length) {
        if (!snapshot.data) throw new Error('Refresh the configuration before saving.');
        let patch: Partial<ProjectConfiguration> = {};
        for (const write of writes.project) {
          const path = persistedProjectSetting(write.path);
          if (write.value === undefined) remove.push(path);
          else patch = setValueAtPath(patch, path, write.value);
        }
        const updated = await api.updateSettingsConfiguration(
          { set: patch, unset: remove },
          version ?? snapshot.data.version,
          projectId
        );
        updateDraft(current => ({ ...current, version: updated.version }));
        await snapshot.refetch();
      }

      if (writes.details.length || writes.system.length) {
        const detailsPatch = Object.fromEntries(writes.details.map(item => [item.path, item.value]));
        const config = { ...site.config, ...Object.fromEntries(writes.system.map(item => [item.path, item.value])) };
        if (config.accentColor === '') delete config.accentColor;
        await api.siteManager.updateSite({
          ...detailsPatch,
          ...(writes.system.length ? { config } : {}),
        });
        const siteDetails = await api.getSiteDetails(site.id);
        setSite(siteDetails);
        updateSystemConfig({
          ...systemConfig,
          ...siteDetails?.config,
          accentColor: siteDetails?.config?.accentColor,
        });
      }

      if (writes.locale.length) {
        await api.updateLocalePreferences(Object.fromEntries(writes.locale.map(item => [item.path, item.value])));
        await locales.refetch();
      }

      updateDraft(() => ({ values: {}, resets: [], saving: false }));
      setSaved(true);
      scrollToTop();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Settings could not be saved.');
    } finally {
      updateDraft(current => ({ ...current, saving: false }));
    }
  };

  const languageOptions = useMemo(
    () =>
      (locales.data?.localisations || []).map((item: { code: string; name?: string; label?: string }) => ({
        code: item.code,
        label: item.name || item.label || item.code,
      })),
    [locales.data]
  );

  const projectState = useMemo(() => {
    if (!projectId) return undefined;
    const inheritance: Record<string, SettingInheritance> = {};
    for (const field of fields) {
      const id = field.id;
      const stored = !resets.includes(id) && (Object.hasOwn(draft, id) || storedFields.has(id));
      inheritance[id] = settingInheritance(stored, values[id], inheritedValues[id], locked.has(id));
    }
    return {
      inheritance,
      resetToSiteDefault: (id: string) => setValue(id, inheritedValues[id], true),
      tabular,
      frozen: !!projectTemplate?.configuration?.frozen,
    };
  }, [
    projectId,
    fields,
    values,
    inheritedValues,
    locked,
    resets,
    draft,
    storedFields,
    setValue,
    tabular,
    projectTemplate,
  ]);

  return {
    project: projectState,
    loading,
    values,
    savedValues: savedValues,
    dirty,
    saving,
    saved,
    error:
      error ||
      (snapshot.isError || projectDetails.isError || locales.isError ? 'Could not load configuration.' : undefined),
    setValue,
    save,
    discard,
    languageOptions,
    systemConfiguration: Object.fromEntries(
      systemFields.flatMap(field =>
        fieldBindings(field).map(({ path }) => [path, getValueAtPath(sources.system, path)])
      )
    ),
    importSystemConfiguration: imported => importFields(imported, systemFields, 'system'),
    projectConfiguration: projectV2 || undefined,
    refresh: () => {
      if (needsProject || projectId) {
        void snapshot.refetch().then(refreshed => {
          if (refreshed) updateDraft(current => ({ ...current, version: refreshed.version }));
        });
      }
      if (projectId && projectDetails.isError) void projectDetails.refetch();
      if (needsLocale && locales.isError) void locales.refetch();
    },
    importProjectConfiguration: imported => importFields(imported, editableProjectFields, 'project'),
  };
}
