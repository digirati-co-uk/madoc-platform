import React, { useMemo } from 'react';
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { SettingsNav } from './SettingsNav';
import { getProjectSettingsPages } from './settings-model';

/** The project header and page frame come from the project route; this adds the settings sidebar. */
export function ProjectSettingsLayout() {
  const { id } = useParams() as { id: string };
  const { pathname } = useLocation();
  const pages = useMemo(() => getProjectSettingsPages(), []);
  const basePath = `/projects/${id}/settings`;

  if (pathname.replace(/\/$/, '') === basePath) {
    return <Navigate to={`${basePath}/${pages[0].id}`} replace />;
  }

  return (
    <div className="flex flex-col gap-6 py-6 md:flex-row md:gap-10">
      <SettingsNav pages={pages} basePath={basePath} />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
