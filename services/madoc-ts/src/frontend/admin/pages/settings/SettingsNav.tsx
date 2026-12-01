import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { HrefLink } from '../../../shared/utility/href-link';
import { SettingsSearch } from './SettingsSearch';
import type { SettingsPageDefinition } from './settings-model';

interface SettingsNavProps {
  pages: SettingsPageDefinition[];
  basePath: string;
}

export function SettingsNav({ pages, basePath }: SettingsNavProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [searching, setSearching] = useState(false);

  return (
    <aside className="shrink-0 md:sticky md:top-4 md:max-h-[calc(100vh-4rem)] md:w-56 md:self-start md:overflow-y-auto">
      <SettingsSearch pages={pages} basePath={basePath} onActiveChange={setSearching} />
      {searching ? null : (
        <nav aria-label={t('Settings')}>
          <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 md:flex-col md:overflow-visible">
            {pages.map(page => {
              const href = `${basePath}/${page.id}`;
              const active = pathname === href;
              return (
                <li key={page.id} className="m-0 p-0">
                  <HrefLink
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={
                      'block whitespace-nowrap rounded px-3 py-2 text-sm no-underline hover:no-underline focus-visible:outline focus-visible:outline-2 ' +
                      (active ? 'bg-slate-900 font-medium text-white' : 'text-slate-700 hover:bg-slate-100')
                    }
                  >
                    {t(page.title)}
                  </HrefLink>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </aside>
  );
}
