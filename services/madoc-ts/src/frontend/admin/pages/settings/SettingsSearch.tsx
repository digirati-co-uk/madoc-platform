import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { useUser } from '../../../shared/hooks/use-site';
import { HrefLink } from '../../../shared/utility/href-link';
import { buildSettingsSearchIndex, searchSettings, settingsSearchHref } from './settings-search';
import type { SettingsPageDefinition } from './settings-model';

interface SettingsSearchProps {
  pages: SettingsPageDefinition[];
  basePath: string;
  /** Receives the query so the parent can swap the page list for the results. */
  onActiveChange?: (active: boolean) => void;
}

export function SettingsSearch({ pages, basePath, onActiveChange }: SettingsSearchProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const isGlobalAdmin = useUser()?.role === 'global_admin';
  const index = useMemo(
    () => buildSettingsSearchIndex(pages, text => t(text), isGlobalAdmin),
    [pages, t, isGlobalAdmin]
  );
  const results = useMemo(() => searchSettings(index, query), [index, query]);
  const active = query.trim().length > 0;

  const update = (value: string) => {
    setQuery(value);
    onActiveChange?.(value.trim().length > 0);
  };

  return (
    <div role="search" className="mb-3">
      <label htmlFor="settings-search" className="sr-only">
        {t('Search settings')}
      </label>
      <input
        id="settings-search"
        type="search"
        autoComplete="off"
        placeholder={t('Search settings')}
        className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        value={query}
        onChange={e => update(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.key === 'Escape') update('');
        }}
      />
      {active ? (
        <div className="mt-2" aria-live="polite">
          {results.length ? (
            <ul className="m-0 list-none space-y-1 p-0">
              {results.map(result => (
                <li key={`${result.kind}:${result.pageId}:${result.anchor || ''}:${result.label}`} className="m-0 p-0">
                  <HrefLink
                    href={settingsSearchHref(basePath, result)}
                    onClick={() => update('')}
                    className="block rounded px-3 py-2 text-sm text-slate-900 no-underline hover:bg-slate-100 hover:no-underline focus-visible:outline focus-visible:outline-2"
                  >
                    <span className="block font-medium">{result.label}</span>
                    <span className="block text-xs text-slate-600">
                      {[result.pageTitle, result.kind === 'field' || result.kind === 'link' ? result.groupTitle : null]
                        .filter(Boolean)
                        .join(' › ')}
                    </span>
                  </HrefLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 px-3 py-2 text-sm text-slate-600">
              {t('No settings match “{{query}}”.', { query: query.trim() })}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
