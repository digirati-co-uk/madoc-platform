import React from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from 'react-query';
import { Button } from '../../../shared/navigation/Button';
import { ModalButton } from '../../../shared/components/Modal';
import { AutocompleteUser } from '../UserAutocomplete';
import { useApi } from '../../../shared/hooks/use-api';
import { useUserPermissions } from '../../../shared/hooks/use-site';
import { useUserDetails } from '../../../shared/hooks/use-user-details';
import { isReviewer } from '../../../shared/utility/user-roles';
import { useProjectCanvasTasks } from '../../hooks/use-project-canvas-tasks';
import { useReleaseCanvasClaim } from '../../hooks/use-release-canvas-claim';
import { useRouteContext } from '../../hooks/use-route-context';
import { AssignManifestToUser } from '../manifest/AssignManifestToUser';
import { AssignTaskToUser } from './AssignUserToTask';
import { PrepareCanvasCaptureModel } from './PrepareCanvasCaptureModel';
import { useSiteConfiguration } from '../SiteConfigurationContext';

export const AssignCanvasToUser: React.FC = () => {
  const { t } = useTranslation();
  const { projectId, canvasId, manifestId, collectionId } = useRouteContext();
  const { data: projectTasks, refetch } = useProjectCanvasTasks();
  const { project } = useSiteConfiguration();
  const api = useApi();
  const { isAdmin } = useUserPermissions();
  const releaseCanvasClaim = useReleaseCanvasClaim();

  const canvasTask = projectTasks?.canvasTask;
  const details = useUserDetails();
  const shouldAssignToManifest =
    project.claimGranularity === 'manifest' || project.contributionMode === 'transcription';

  const [assignUser] = useMutation(async (user: AutocompleteUser) => {
    if (projectId) {
      await api.createResourceClaim(projectId, {
        revisionId: undefined,
        manifestId,
        canvasId,
        collectionId,
        status: 0,
        userId: user.id,
      });
    }
  });

  if (shouldAssignToManifest) {
    return <AssignManifestToUser />;
  }

  if (!details || !details.user || !isReviewer(details, true) || !projectId) {
    return null;
  }

  return (
    <ModalButton
      as={Button}
      title={t('Assign to user')}
      render={() =>
        canvasTask && canvasTask.id ? (
          <AssignTaskToUser
            taskId={canvasTask.id}
            taskType="crowdsourcing-task"
            onAssignUser={async user => {
              await assignUser(user, { throwOnError: true });
              await refetch();
            }}
            onUnassignUser={
              isAdmin && canvasId
                ? (taskId, userId) => releaseCanvasClaim({ projectId, canvasId, manifestId, taskId, userId })
                : undefined
            }
          />
        ) : (
          <PrepareCanvasCaptureModel />
        )
      }
    >
      {t('Assign')}
    </ModalButton>
  );
};
