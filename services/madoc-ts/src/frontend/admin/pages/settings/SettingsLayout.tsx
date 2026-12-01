import { useTranslation } from 'react-i18next';
import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { WidePage } from '../../../shared/layout/WidePage';
import { AdminHeader } from '../../molecules/AdminHeader';
import { SettingsNav } from './SettingsNav';
import { SETTINGS_PAGES } from './settings-model';

export function settingsPath(pageId: string) {
  return `/settings/${pageId}`;
}

export function SettingsLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  if (pathname.replace(/\/$/, '') === '/settings') {
    return <Navigate to={settingsPath('general')} replace />;
  }

  return (
    <>
      <AdminHeader title={t('Settings')} breadcrumbs={[{ label: t('Site admin'), link: '/' }]} />
      <WidePage>
        <div className="flex flex-col gap-6 py-6 md:flex-row md:gap-10">
          <SettingsNav pages={SETTINGS_PAGES} basePath="/settings" />
          <div className="min-w-0 flex-1">
            <Outlet />
          </div>
        </div>
      </WidePage>
    </>
  );
}

/** Keep the settings navigation alongside existing management pages and their subroutes. */
export function SettingsChildLayout() {
  return (
    <div className="flex flex-col gap-6 px-5 py-6 md:flex-row md:gap-8">
      <SettingsNav pages={SETTINGS_PAGES} basePath="/settings" />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
