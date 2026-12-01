import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useUser } from '../../../shared/hooks/use-site';
import { HrefLink } from '../../../shared/utility/href-link';
import { isSettingsChildPath, settingsChildLinks } from './settings-children';
import { SettingsSearch } from './SettingsSearch';
import type { SettingsPageDefinition } from './settings-model';

interface SettingsNavProps {
  pages: SettingsPageDefinition[];
  basePath: string;
}

export function SettingsNav({ pages, basePath }: SettingsNavProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isGlobalAdmin = useUser()?.role === 'global_admin';
  const [searching, setSearching] = useState(false);

  const links = pages.map(page => {
    const href = `${basePath}/${page.id}`;
    const children = settingsChildLinks(page).filter(link => isGlobalAdmin || !link.globalAdminOnly);
    const selected = children.find(link => isSettingsChildPath(pathname, link.href));
    return { page, href, children, selected, active: pathname === href || !!selected };
  });
  const current = links.find(link => link.active);

  const childMenu = (classes: string) =>
    current?.children.length ? (
      <ul className={`m-0 list-none gap-1 border-slate-200 p-0 ${classes}`}>
        {current.children.map(child => (
          <li key={child.href} className="m-0 p-0">
            <HrefLink
              href={child.href}
              aria-current={current.selected?.href === child.href ? 'page' : undefined}
              className={
                'block whitespace-nowrap rounded px-3 py-1.5 text-sm no-underline hover:no-underline focus-visible:outline focus-visible:outline-2 ' +
                (current.selected?.href === child.href
                  ? 'bg-slate-100 font-semibold text-slate-900'
                  : 'text-slate-600 hover:bg-slate-100')
              }
            >
              {t(child.menuLabel || child.label)}
            </HrefLink>
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <aside className="shrink-0 md:sticky md:top-4 md:max-h-[calc(100vh-4rem)] md:w-56 md:self-start md:overflow-y-auto">
      <SettingsSearch pages={pages} basePath={basePath} onActiveChange={setSearching} />
      {searching ? null : (
        <nav aria-label={t('Settings')}>
          <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 md:flex-col md:overflow-visible">
            {links.map(({ page, href, active, selected }) => (
              <li key={page.id} className="m-0 p-0">
                <HrefLink
                  href={href}
                  aria-current={active && !selected ? 'page' : undefined}
                  className={
                    'block whitespace-nowrap rounded px-3 py-2 text-sm no-underline hover:no-underline focus-visible:outline focus-visible:outline-2 ' +
                    (active ? 'bg-slate-900 font-medium text-white' : 'text-slate-700 hover:bg-slate-100')
                  }
                >
                  {t(page.title)}
                </HrefLink>
                {active ? childMenu('ml-3 mt-1 hidden border-l pl-1 md:block') : null}
              </li>
            ))}
          </ul>
          {childMenu('mt-2 flex overflow-x-auto border-t pt-2 md:hidden')}
        </nav>
      )}
    </aside>
  );
}
