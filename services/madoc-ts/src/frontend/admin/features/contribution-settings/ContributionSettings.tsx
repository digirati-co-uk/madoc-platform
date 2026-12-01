import { forwardRef, useId, useImperativeHandle, useMemo, useState } from 'react';
import deepmerge from 'deepmerge';
import { useTranslation } from 'react-i18next';
import type { ProjectConfigurationNEW } from '../../../../types/schemas/project-configuration';
import type { ProjectConfigTemplate } from '../../../shared/configuration/site-config';
import { contributionSettingsGroups, ContributionField } from './contribution-fields';
import { isSettingLocked, isSettingsObject } from '../../utility/configuration-locks';

export interface ContributionSettingsRef {
  getData(): Record<string, unknown>;
}

interface ContributionSettingsProps {
  configuration: ProjectConfigurationNEW;
  template: ProjectConfigTemplate;
  locks: readonly string[];
}

function readPath(object: object, path: string) {
  return path.split('.').reduce<unknown>((value, key) => (isSettingsObject(value) ? value[key] : undefined), object);
}

function settingPatch(path: string, value: unknown) {
  return path
    .split('.')
    .reduceRight<Record<string, unknown>>(
      (patch, key, index, parts) => ({ [key]: index === parts.length - 1 ? value : patch }),
      {}
    );
}

function SettingControl({
  field,
  value,
  locked,
  onChange,
}: {
  field: ContributionField;
  value: unknown;
  locked: boolean;
  onChange: (value: unknown) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const description = field.description ? `${id}-help` : undefined;
  const inputClass = 'rounded border border-slate-400 bg-white px-2 py-1 disabled:bg-slate-100 disabled:text-slate-600';
  const shown = value ?? field.defaultValue;
  const label = (
    <>
      {t(field.label)}
      {locked ? (
        <span className="ml-2 text-xs font-normal text-slate-600">{t('Locked by project template')}</span>
      ) : null}
    </>
  );

  return (
    <div className="space-y-1">
      {field.kind === 'toggle' ? (
        <label className="flex w-fit items-center gap-2 font-medium" htmlFor={id}>
          <input
            id={id}
            type="checkbox"
            disabled={locked}
            aria-describedby={description}
            checked={field.inverted ? !shown : Boolean(shown)}
            onChange={event => onChange(field.inverted ? !event.target.checked : event.target.checked)}
          />
          <span>{label}</span>
        </label>
      ) : (
        <>
          <label className="block font-medium" htmlFor={id}>
            {label}
          </label>
          {field.kind === 'select' ? (
            <select
              id={id}
              disabled={locked}
              aria-describedby={description}
              className={inputClass}
              value={typeof shown === 'string' ? shown : ''}
              onChange={event => onChange(event.target.value)}
            >
              {shown === undefined ? (
                <option value="" disabled>
                  {t('Use default')}
                </option>
              ) : null}
              {field.options?.map(option => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={id}
              type={field.numeric ? 'number' : field.kind === 'color' ? 'color' : 'text'}
              min={field.numeric ? 0 : undefined}
              step={field.numeric ? 1 : undefined}
              disabled={locked}
              aria-describedby={description}
              className={inputClass}
              value={typeof shown === 'number' || typeof shown === 'string' ? shown : ''}
              onChange={event => {
                const input = event.currentTarget;
                if (!input.validity.valid) return;
                onChange(
                  field.numeric === 'number-or-off' ? (input.value === '' ? false : input.valueAsNumber) : input.value
                );
              }}
            />
          )}
        </>
      )}
      {field.description ? (
        <p id={description} className="text-sm text-slate-600">
          {t(field.description)}
        </p>
      ) : null}
    </div>
  );
}

export const ContributionSettings = forwardRef<ContributionSettingsRef, ContributionSettingsProps>(
  function ContributionSettings({ configuration, template, locks }, ref) {
    const { t } = useTranslation();
    const prefix = useId();
    const groups = useMemo(() => contributionSettingsGroups(template), [template]);
    const [draft, setDraft] = useState<Record<string, unknown>>({});
    const [search, setSearch] = useState('');
    useImperativeHandle(ref, () => ({ getData: () => draft }), [draft]);
    const values = useMemo(() => deepmerge(configuration, draft), [configuration, draft]);
    const read = (path: string) => readPath(values, path);
    const query = search.trim().toLocaleLowerCase();
    const visibleGroups = groups
      .map((group, index) => ({
        ...group,
        id: `${prefix}-${index}`,
        fields: group.fields.filter(
          field =>
            (!field.visibleWhen || field.visibleWhen(read)) &&
            (!query ||
              [group.title, field.label, field.description].some(
                label => label && t(label).toLocaleLowerCase().includes(query)
              ))
        ),
      }))
      .filter(group => group.fields.length);

    return (
      <div className="max-w-3xl space-y-6">
        <label className="block w-fit text-sm font-medium">
          {t('Search contribution settings')}
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="mt-1 block rounded border border-slate-400 bg-white px-2 py-1"
          />
        </label>
        <nav aria-label={t('Contribution settings sections')} className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {visibleGroups.map(group => (
            <a key={group.title} className="underline" href={`#${group.id}`}>
              {t(group.title)}
            </a>
          ))}
        </nav>
        {!visibleGroups.length ? <p role="status">{t('No matching contribution settings')}</p> : null}
        {visibleGroups.map(group => (
          <fieldset
            key={group.title}
            id={group.id}
            className="scroll-mt-28 space-y-4 rounded border border-slate-300 p-4"
          >
            <legend className="px-1 font-semibold">{t(group.title)}</legend>
            {group.fields.map(field => (
              <SettingControl
                key={field.path}
                field={field}
                locked={isSettingLocked(field.path, locks)}
                value={read(field.path)}
                onChange={value => setDraft(previous => deepmerge(previous, settingPatch(field.path, value)))}
              />
            ))}
          </fieldset>
        ))}
      </div>
    );
  }
);
