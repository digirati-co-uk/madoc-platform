import React, { useMemo, useState } from 'react';
import { RouteObject, useLocation } from 'react-router-dom';
import { CurrentUserWithScope, Site, SystemConfig } from '../../extensions/site-manager/types';
import { ApiClient } from '../../gateway/api';
import { useTranslation } from 'react-i18next';
import { GlobalStyles } from '../shared/typography/GlobalStyles';
import { AdminLayoutContainer, AdminLayoutMain, AdminLayoutMenu } from './components/AdminMenu';
import { TwoFactorBanner } from '../shared/components/TwoFactorBanner';
import { UserBar } from '../shared/components/UserBar';
import { RenderConfigRoutes } from '../shared/utility/server-utils';
import { ApiContext, useIsApiRestarting } from '../shared/hooks/use-api';
import { ErrorMessage } from '../shared/callouts/ErrorMessage';
import '../shared/capture-models/plugins';
import { SiteProvider } from '../shared/hooks/use-site';
import { accentCssVariables } from '../shared/utility/make-color-accessible';
import { Helmet } from 'react-helmet';
import { AdminSidebar } from './molecules/AdminSidebar';
import { SettingsDraftsProvider } from './pages/settings/settings-drafts';
import './index.css';

export type AdminAppProps = {
  jwt?: string;
  api: ApiClient;
  routes: RouteObject[];
  user: CurrentUserWithScope;
  site: Site;
  supportedLocales: Array<{ label: string; code: string }>;
  contentLanguages: Array<{ label: string; code: string }>;
  displayLanguages: Array<{ label: string; code: string }>;
  defaultLocale: string;
  systemConfig: SystemConfig;
};

const AdminApp: React.FC<AdminAppProps> = ({
  api,
  routes,
  site,
  user,
  supportedLocales,
  contentLanguages,
  displayLanguages,
  defaultLocale,
  systemConfig,
}) => {
  const { i18n, t } = useTranslation();
  const { pathname } = useLocation();
  const restarting = useIsApiRestarting(api);
  const viewingDirection = useMemo(() => i18n.dir(i18n.language), [i18n.language]);
  const [updatedSite, setSite] = useState(site);
  const [updatedSystemConfig, updateSystemConfig] = useState(systemConfig);
  const isProjectCreationRoute = /^\/projects\/create\/[^/]+(?:\/.*)?$/.test(pathname);

  return (
    <div lang={i18n.language} dir={viewingDirection}>
      <Helmet>
        <style>{accentCssVariables(updatedSite.config?.accentColor)}</style>
      </Helmet>
      <SiteProvider
        value={useMemo(
          () => ({
            site: updatedSite,
            setSite,
            user,
            supportedLocales,
            defaultLocale,
            contentLanguages,
            displayLanguages,
            navigationOptions: { enableProjects: true, enableCollections: true },
            systemConfig: updatedSystemConfig,
            updateSystemConfig,
          }),
          [updatedSite, user, supportedLocales, defaultLocale, contentLanguages, displayLanguages, updatedSystemConfig]
        )}
      >
        <ApiContext.Provider value={api}>
          <GlobalStyles />
          <UserBar user={user} admin />
          <TwoFactorBanner />
          {restarting ? <ErrorMessage>{t('Lost connection to server, retrying...')}</ErrorMessage> : null}
          <AdminLayoutContainer>
            {!isProjectCreationRoute ? (
              <AdminLayoutMenu>
                <AdminSidebar />
              </AdminLayoutMenu>
            ) : null}
            <AdminLayoutMain>
              <SettingsDraftsProvider>
                <RenderConfigRoutes routes={routes} />
              </SettingsDraftsProvider>
            </AdminLayoutMain>
          </AdminLayoutContainer>
        </ApiContext.Provider>
      </SiteProvider>
    </div>
  );
};

export default AdminApp;
