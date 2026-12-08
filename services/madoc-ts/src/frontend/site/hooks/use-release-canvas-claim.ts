import { useQueryCache } from 'react-query';
import { useApi } from '../../shared/hooks/use-api';

export function useReleaseCanvasClaim() {
  const api = useApi();
  const cache = useQueryCache();

  return async ({
    projectId,
    ...claim
  }: { projectId: string } & Parameters<typeof api.revokeResourceClaimOnCanvas>[1]) => {
    await api.revokeResourceClaimOnCanvas(projectId, claim);
    await Promise.all([
      cache.invalidateQueries('contributor-tasks'),
      cache.invalidateQueries('current-user'),
      cache.invalidateQueries(['getSiteProjectCanvasTasks', { args: [projectId, claim.canvasId] }]),
      cache.invalidateQueries(['getSiteProjectManifestTasks', { args: [projectId, claim.manifestId] }]),
    ]);
  };
}
