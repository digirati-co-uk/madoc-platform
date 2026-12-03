import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import React, { useEffect } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useUser } from '../../../shared/hooks/use-site';
import { HrefLink } from '../../../shared/utility/href-link';
import { SuccessMessage } from '../../../shared/callouts/SuccessMessage';
import { EmptyState } from '../../../shared/layout/EmptyState';
import { ConfigurationImportExport } from '../../components/ConfigurationImportExport';
import { ArrowForwardIcon } from '../../../shared/icons/ArrowForwardIcon';
import { SettingsInfoButton } from './SettingsInfoButton';
import { groupInfoKey } from './settings-info';
import { settingsFieldAnchor } from './settings-search';
import { applyAccentPreview } from './accent-preview';
import { AuthMessagesEditor } from './AuthMessagesEditor';
import { SettingsContents } from './SettingsContents';
import { SettingsSaveBar } from './SettingsSaveBar';
import { SettingsFieldControl } from './SettingsFieldControl';
import {
  fieldBindings,
  getProjectSettingsPages,
  getSettingsPage,
  PROJECT_DEFAULTS_NOTICE,
  SCOPE_LABELS,
  SettingsField,
  SettingsGroup,
  SettingsPageDefinition,
  SettingsValues,
} from './settings-model';
import { SettingsForm, useSettingsForm } from './use-settings-form';
import { SettingsButton as Button } from './SettingsButton';

const ACCENT_FIELD_ID = 'system.accentColor';
const HIGHLIGHT_CLASSES = ['bg-amber-50', 'ring-4', 'ring-amber-50', 'rounded'];

function ScopeBadge({ scope }: { scope: SettingsGroup['scope'] }) {
  const { t } = useTranslation();
  const { label, explanation } = SCOPE_LABELS[scope];
  return (
    <>
      <span
        className={
          'rounded-full px-2 py-0.5 text-xs font-medium ' +
          (scope === 'site' ? 'bg-slate-100 text-slate-700' : 'bg-blue-50 text-blue-800')
        }
      >
        {t(label)}
      </span>
      <span className="text-sm text-slate-500">{t(explanation)}</span>
    </>
  );
}

function visibleFields(fields: SettingsField[] | undefined, values: SettingsValues, tabular: boolean | undefined) {
  return (fields || []).filter(
    field =>
      // On a project, tabular-only options only appear for tabular projects.
      !(tabular === false && field.tabularOnly) &&
      !(tabular === true && field.standardOnly) &&
      (!field.visibleWhen || field.visibleWhen(values))
  );
}

/** Toggles size to their label so the info icon sits beside the text; every other control keeps a full-width column. */
function controlWidth(field: SettingsField) {
  if (field.kind === 'toggle') return 'min-w-0';
  return field.kind === 'languages' ? 'w-full min-w-0 max-w-xl' : 'w-full min-w-0 max-w-md';
}

function formatValue(field: SettingsField, value: unknown, t: TFunction): string {
  switch (field.kind) {
    case 'toggle':
      return value ? t('On') : t('Off');
    case 'select':
      return t(field.options.find(option => option.value === value)?.label || 'Not set');
    case 'choice':
      return t(field.options.find(option => option.value === value)?.label || 'Not set');
    default:
      return value === '' || value === undefined || value === null ? t('Not set') : String(value);
  }
}

function InheritanceStatus({ field, form }: { field: SettingsField; form: SettingsForm }) {
  const { t } = useTranslation();
  const state = form.project?.inheritance[field.id];
  if (!state) return null;

  return (
    <div
      className={`mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 ${field.kind === 'toggle' ? 'pl-7' : ''}`}
    >
      {state.locked ? (
        <span>{t('Set by the project template')}</span>
      ) : state.stored ? (
        <>
          {state.overridden ? (
            <>
              <span className="font-medium text-amber-900">{t('Project override')}</span>
              {field.kind === 'reviewer-pool' ? null : (
                <span>{t('Site default is {{value}}', { value: formatValue(field, state.inherited, t) })}</span>
              )}
            </>
          ) : (
            <span>{t('Saved on this project and matches the site default')}</span>
          )}
          <Button variant="link" type="button" onClick={() => form.project?.resetToSiteDefault(field.id)}>
            {t('Use site default')}
          </Button>
        </>
      ) : (
        <span>{t('Inherited from site defaults')}</span>
      )}
    </div>
  );
}

function FieldList({ fields, form }: { fields: SettingsField[]; form: SettingsForm }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      {fields.map(field => (
        <div
          key={field.id}
          id={settingsFieldAnchor(field.id)}
          className={
            'scroll-mt-6 transition-colors ' +
            (form.project?.inheritance[field.id]?.overridden && !form.project.inheritance[field.id].locked
              ? '-ml-3 border-l-2 border-amber-400 pl-[10px]'
              : '')
          }
        >
          <div className="flex items-start gap-1">
            <div className={controlWidth(field)}>
              <SettingsFieldControl
                field={field}
                value={form.values[field.id]}
                onChange={value => form.setValue(field.id, value)}
                languageOptions={form.languageOptions}
                disabled={form.project?.inheritance[field.id]?.locked}
                labelAddon={
                  <SettingsInfoButton infoKey={field.id} label={t(field.label)} bindings={fieldBindings(field)} />
                }
              />
            </div>
          </div>
          {field.id === ACCENT_FIELD_ID && form.values[field.id] !== form.savedValues[field.id] ? (
            <p className="m-0 mt-1 text-xs text-slate-500">
              {t('Previewing across the admin. Save changes to keep it.')}
            </p>
          ) : null}
          <InheritanceStatus field={field} form={form} />
        </div>
      ))}
    </div>
  );
}

function Advanced({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <details className="mt-5 rounded border border-slate-200 px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium text-slate-800">{t('Advanced')}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function groupHasContent(group: SettingsGroup, form: SettingsForm, isGlobalAdmin: boolean) {
  const fields = visibleFields(group.fields, form.values, form.project?.tabular);
  const links = (group.links || []).filter(link => isGlobalAdmin || !link.globalAdminOnly);
  return fields.length > 0 || links.length > 0;
}

interface GroupSectionProps {
  group: SettingsGroup;
  form: SettingsForm;
  isGlobalAdmin: boolean;
  /** Set on a project: the settings page whose site defaults apply here. */
  siteDefaultsHref?: string;
}

function GroupSection({ group, form, isGlobalAdmin, siteDefaultsHref }: GroupSectionProps) {
  const { t } = useTranslation();
  const fields = visibleFields(group.fields, form.values, form.project?.tabular);
  const everyday = group.advanced ? [] : fields.filter(field => !field.advanced);
  const specialist = group.advanced ? fields : fields.filter(field => field.advanced);
  const links = (group.links || []).filter(link => isGlobalAdmin || !link.globalAdminOnly);

  if (!fields.length && !links.length) return null;

  const overriddenCount = fields.filter(field => {
    const state = form.project?.inheritance[field.id];
    return state?.overridden && !state.locked;
  }).length;

  const body = (
    <>
      {group.description ? <p className="mb-4 max-w-xl text-sm text-slate-600">{t(group.description)}</p> : null}
      {everyday.length && group.preview === 'auth-messages' ? (
        <AuthMessagesEditor values={form.values}>
          <FieldList fields={everyday} form={form} />
        </AuthMessagesEditor>
      ) : everyday.length ? (
        <FieldList fields={everyday} form={form} />
      ) : null}
      {group.advanced && specialist.length ? <FieldList fields={specialist} form={form} /> : null}
      {!group.advanced && specialist.length ? (
        <Advanced>
          <FieldList fields={specialist} form={form} />
        </Advanced>
      ) : null}
      {links.length ? (
        <ul className="m-0 mt-5 grid list-none gap-3 p-0 sm:grid-cols-2">
          {links.map(link => (
            <li key={link.href} className="m-0 p-0">
              <HrefLink
                href={link.href}
                className="group flex h-full items-center justify-between gap-3 rounded border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 no-underline shadow-sm hover:border-slate-400 hover:bg-slate-50 hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span>
                  <span className="block">{t(link.label)}</span>
                  {link.description ? (
                    <span className="mt-0.5 block text-xs font-normal text-slate-600">{t(link.description)}</span>
                  ) : null}
                </span>
                <ArrowForwardIcon
                  aria-hidden="true"
                  className="shrink-0 text-lg text-slate-500 group-hover:text-slate-900"
                />
              </HrefLink>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );

  return (
    <section
      id={group.id}
      aria-labelledby={`${group.id}-heading`}
      className="scroll-mt-4 border-t border-slate-200 py-6"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={`${group.id}-heading`} className="m-0 text-lg font-semibold text-slate-900">
          {t(group.title)}
        </h2>
        <SettingsInfoButton infoKey={groupInfoKey(group.id)} label={t(group.title)} />
        {siteDefaultsHref ? (
          <>
            {overriddenCount ? (
              <span className="text-sm text-amber-800">{t('{{count}} override', { count: overriddenCount })}</span>
            ) : null}
            <HrefLink href={`${siteDefaultsHref}#${group.id}`} className="text-sm">
              {t('Edit site defaults')}
            </HrefLink>
          </>
        ) : (
          <ScopeBadge scope={group.scope} />
        )}
      </div>
      {group.advanced ? <Advanced>{body}</Advanced> : body}
    </section>
  );
}

/** Narrow screens have no room for the side rail, so the contents stay inline. */
function OnThisPageInline({ groups }: { groups: SettingsGroup[] }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('On this page')} className="mb-2 rounded bg-slate-50 px-4 py-3 text-sm xl:hidden">
      <div className="mb-1 font-medium text-slate-900">{t('On this page')}</div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {groups.map(group => (
          <li key={group.id}>
            <a href={`#${group.id}`}>{t(group.title)}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Scroll to, open and briefly highlight whatever the URL hash points at, e.g. a search result. */
function useScrollToHash(ready: boolean) {
  const { hash, pathname } = useLocation();

  useEffect(() => {
    if (!ready || !hash) return;
    let target: string;
    try {
      target = decodeURIComponent(hash.slice(1));
    } catch {
      return;
    }
    const element = document.getElementById(target);
    if (!element) return;
    const details = element.closest('details');
    if (details) details.open = true;
    element.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const focus = element.querySelector<HTMLElement>('input, select, textarea, button, a[href]') || element;
    if (focus === element) element.tabIndex = -1;
    focus.focus({ preventScroll: true });
    if (!element.id.startsWith('field-')) return;
    element.classList.add(...HIGHLIGHT_CLASSES);
    const timer = window.setTimeout(() => element.classList.remove(...HIGHLIGHT_CLASSES), 2500);
    return () => window.clearTimeout(timer);
  }, [ready, hash, pathname]);
}

interface SettingsPageViewProps {
  page: SettingsPageDefinition;
  /** Edit this project's overrides instead of the site settings. */
  projectId?: string;
}

function SettingsPageView({ page, projectId }: SettingsPageViewProps) {
  const { t } = useTranslation();
  const isGlobalAdmin = useUser()?.role === 'global_admin';
  const form = useSettingsForm(page, projectId);
  const hasProjectDefaults = page.groups.some(group => group.scope === 'project-default');
  useScrollToHash(!form.loading);

  // Preview an unsaved accent colour on the whole interface. Cleared when it is saved, discarded or the page is left.
  const accent = form.values[ACCENT_FIELD_ID];
  const savedAccent = form.savedValues[ACCENT_FIELD_ID];
  useEffect(() => {
    if (typeof accent !== 'string' || accent === savedAccent) {
      applyAccentPreview(null);
      return;
    }
    applyAccentPreview(accent);
    return () => applyAccentPreview(null);
  }, [accent, savedAccent]);

  if (form.loading) {
    return <p className="py-6 text-sm text-slate-600">{t('Loading settings…')}</p>;
  }

  if (form.project?.frozen) {
    return <EmptyState>{t('There are no settings for this project type')}</EmptyState>;
  }

  const siteDefaultsHref = projectId ? `/settings/${page.id}` : undefined;
  const contentGroups = page.groups.filter(group => groupHasContent(group, form, isGlobalAdmin));
  const contentsItems = page.showContents ? contentGroups.map(group => ({ id: group.id, title: t(group.title) })) : [];

  return (
    <div className="flex items-start gap-10">
      <form
        className="min-w-0 flex-1"
        onSubmit={event => {
          event.preventDefault();
          void form.save();
        }}
      >
        <fieldset disabled={form.saving} className="min-w-0 border-0 p-0">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="m-0 text-2xl font-semibold text-slate-900">{t(page.title)}</h1>
              <p className="mt-1 max-w-xl text-sm text-slate-600">{t(page.description)}</p>
            </div>
            <div className="flex flex-wrap gap-x-3">
              {form.projectConfiguration && hasProjectDefaults ? (
                <ConfigurationImportExport
                  configuration={form.projectConfiguration}
                  scope={projectId ? 'project' : 'site-project'}
                  label={projectId ? t('Config import/export') : t('Project defaults import/export')}
                  onImport={form.importProjectConfiguration}
                />
              ) : null}
              {!projectId &&
              page.groups.some(group =>
                group.fields?.some(field => fieldBindings(field).some(binding => binding.store === 'system'))
              ) ? (
                <ConfigurationImportExport
                  configuration={form.systemConfiguration}
                  scope="site"
                  label={t('Site configuration import/export')}
                  onImport={form.importSystemConfiguration}
                />
              ) : null}
            </div>
          </div>

          {form.saved ? <SuccessMessage $margin>{t('Settings saved')}</SuccessMessage> : null}
          {form.error ? (
            <p role="alert" className="mb-4 rounded bg-red-50 px-4 py-3 text-sm text-red-800">
              {t(form.error)} {form.dirty ? t('Your edits are still shown.') : null}{' '}
              <Button variant="link" type="button" onClick={form.refresh}>
                {t('Refresh settings')}
              </Button>
            </p>
          ) : null}
          {projectId ? (
            <p className="mb-4 max-w-xl rounded border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              {t(
                'Settings you change here apply only to this project. Use the site default to let a setting follow future site changes.'
              )}
            </p>
          ) : hasProjectDefaults ? (
            <p className="mb-4 max-w-xl rounded border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              {t(PROJECT_DEFAULTS_NOTICE)}
            </p>
          ) : null}
          {contentsItems.length > 1 ? <OnThisPageInline groups={contentGroups} /> : null}

          {contentGroups.map(group => (
            <GroupSection
              key={group.id}
              group={group}
              form={form}
              isGlobalAdmin={isGlobalAdmin}
              siteDefaultsHref={siteDefaultsHref}
            />
          ))}

          <SettingsSaveBar dirty={form.dirty} saving={form.saving} onDiscard={form.discard} />
        </fieldset>
      </form>
      {contentsItems.length > 1 ? (
        <aside className="sticky top-4 hidden w-48 shrink-0 self-start pt-2 xl:block">
          <SettingsContents items={contentsItems} />
        </aside>
      ) : null}
    </div>
  );
}

export function SettingsPage() {
  const { pageId } = useParams() as { pageId: string };
  const page = getSettingsPage(pageId);

  if (!page) {
    return <Navigate to="/settings/general" replace />;
  }

  return <SettingsPageView key={page.id} page={page} />;
}

export function ProjectSettingsPage() {
  const { id, pageId } = useParams() as { id: string; pageId: string };
  const pages = React.useMemo(() => getProjectSettingsPages(), []);
  const page = pages.find(item => item.id === pageId);

  if (!page) {
    return <Navigate to={`/projects/${id}/settings/${pages[0].id}`} replace />;
  }

  return <SettingsPageView key={`${id}:${page.id}`} page={page} projectId={id} />;
}
