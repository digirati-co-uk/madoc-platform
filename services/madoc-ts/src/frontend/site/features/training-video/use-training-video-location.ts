import { matchPath, useLocation } from 'react-router-dom';
import { useRouteContext } from '../../hooks/use-route-context';
import { isTrainingVideoContributionPath } from './training-video-rules';

/**
 * The project for the current page. The site header renders above the project
 * routes, so it can't read the route params and falls back to the URL.
 */
export function useTrainingVideoProjectSlug(): string | undefined {
  const { projectId } = useRouteContext();
  const { pathname } = useLocation();
  return projectId || matchPath('/projects/:slug/*', pathname)?.params.slug || undefined;
}

export function useIsContributionPage(): boolean {
  return isTrainingVideoContributionPath(useLocation().pathname);
}
