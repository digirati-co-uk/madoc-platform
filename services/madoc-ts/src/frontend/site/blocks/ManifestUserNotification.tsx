import React from 'react';
import { useTranslation } from 'react-i18next';
import { blockEditorFor } from '../../../extensions/page-blocks/block-editor-for';
import { allowsEarlyManifestSubmission } from '../../../utility/allow-early-manifest-submission';
import { ErrorMessage } from '../../shared/callouts/ErrorMessage';
import { InfoMessage } from '../../shared/callouts/InfoMessage';
import { SuccessMessage } from '../../shared/callouts/SuccessMessage';
import { WarningMessage } from '../../shared/callouts/WarningMessage';
import { useData } from '../../shared/hooks/use-data';
import { useManifestTask } from '../hooks/use-manifest-task';
import { useProjectStatus } from '../hooks/use-project-status';
import { useRouteContext } from '../hooks/use-route-context';
import { ManifestLoader } from '../pages/loaders/manifest-loader';
import { useSiteConfiguration } from '../features/SiteConfigurationContext';
import { useManifestUserTasks } from '../hooks/use-manifest-user-tasks';
import { SubmitManifestForReview } from '../features/manifest/SubmitManifestForReview';

export function ManifestUserNotification(props: { isModal?: boolean }) {
  const { projectId, manifestId } = useRouteContext();
  const { refetch: refetchManifest } = useData(ManifestLoader);
  const config = useSiteConfiguration();
  const {
    isManifestComplete,
    canClaimManifest,
    userManifestTask,
    userManifestStats,
    isFetched,
    refetch,
    filteredTasks,
    hasExpired,
  } = useManifestTask();
  const { inProgress, done, inReview } = filteredTasks;
  const { isActive } = useProjectStatus();
  const { t } = useTranslation();
  const { user, preventFurtherSubmission } = useManifestUserTasks();
  const isEdit = !preventFurtherSubmission && props.isModal;

  if (!projectId || !manifestId || !isFetched || !isActive || !user) {
    return null;
  }

  const canReclaim = config.project.claimGranularity === 'manifest' && hasExpired && canClaimManifest;
  const taskIsDone = done.length > 0;

  if (canReclaim) {
    return (
      <WarningMessage>
        {t('Your claim on this manifest has expired, but you can continue where you left off')}
      </WarningMessage>
    );
  }

  if (hasExpired && !canReclaim) {
    return <ErrorMessage>{t('Your claim on this manifest has expired')}</ErrorMessage>;
  }

  if (isManifestComplete && !isEdit) {
    return <InfoMessage>{t('This manifest is complete')}</InfoMessage>;
  }

  if (config.project.claimGranularity === 'manifest' && !canClaimManifest && !userManifestTask) {
    return <InfoMessage>{t('Maximum number of contributors reached')}</InfoMessage>;
  }

  if (inReview.length && !isEdit) {
    return <WarningMessage>{t('This manifest is currently in review')}</WarningMessage>;
  }

  if (inProgress.length) {
    const temporaryHold = userManifestTask && userManifestTask.status === 0;
    if (temporaryHold) {
      return null;
    }

    return (
      <>
        <InfoMessage>{t('You are currently working on this manifest')}</InfoMessage>
        {!props.isModal &&
        allowsEarlyManifestSubmission(config.project) &&
        userManifestTask?.id &&
        (userManifestTask.status === 1 || userManifestTask.status === 4) ? (
          <SubmitManifestForReview
            key={userManifestTask.id}
            projectId={projectId}
            manifestId={manifestId}
            claimId={userManifestTask.id}
            submittedPages={userManifestStats?.done}
            onSubmitted={() => void Promise.allSettled([refetch(), refetchManifest()])}
          />
        ) : null}
      </>
    );
  }

  if (taskIsDone && !isEdit) {
    return <SuccessMessage>{t('You have already completed this manifest')}</SuccessMessage>;
  }

  return null;
}

blockEditorFor(ManifestUserNotification, {
  type: 'default.ManifestUserNotification',
  label: 'Manifest user notifications',
  anyContext: ['manifest'],
  requiredContext: ['project', 'manifest'],
  editor: {},
});
