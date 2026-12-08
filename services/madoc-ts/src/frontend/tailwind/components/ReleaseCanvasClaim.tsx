import React from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from 'react-query';
import { SubjectSnippet } from '../../../extensions/tasks/resolvers/subject-resolver';
import { BaseTask } from '../../../gateway/tasks/base-task';
import { ProjectFull } from '../../../types/project-full';
import { isDraftResourceClaim } from '../../../utility/claim-utilities';
import { ErrorMessage } from '../../shared/callouts/ErrorMessage';
import { useUser } from '../../shared/hooks/use-site';
import { useSiteConfiguration } from '../../site/features/SiteConfigurationContext';
import { useReleaseCanvasClaim } from '../../site/hooks/use-release-canvas-claim';
import { useRouteContext } from '../../site/hooks/use-route-context';
import { useTaskMetadata } from '../../site/hooks/use-task-metadata';

export function ReleaseCanvasClaim({
  task,
  next,
  project,
  onReleased,
  className = 'px-2 py-2 border border-t-0 bg-white',
}: {
  task: BaseTask;
  next?: boolean;
  project?: Pick<ProjectFull, 'slug' | 'config'>;
  onReleased?: () => Promise<unknown>;
  className?: string;
}) {
  const { t } = useTranslation();
  const route = useRouteContext();
  const configuration = useSiteConfiguration();
  const projectId = project?.slug ?? route.projectId;
  const config = project?.config ?? configuration.project;
  const { subject } = useTaskMetadata<{ subject?: SubjectSnippet }>(task);
  const user = useUser();
  const releaseCanvasClaim = useReleaseCanvasClaim();
  const [release, { isLoading, isError }] = useMutation(releaseCanvasClaim, { onSuccess: onReleased });
  const taskId = task.id;

  if (
    next ||
    !projectId ||
    !taskId ||
    !user ||
    task.assignee?.id !== `urn:madoc:user:${user.id}` ||
    subject?.type !== 'canvas' ||
    config.claimGranularity === 'manifest' ||
    config.contributionMode === 'transcription' ||
    config.preventCanvasClaimRelease ||
    !isDraftResourceClaim(task)
  ) {
    return null;
  }

  return (
    <div className={`flex flex-col items-start gap-2 ${className}`}>
      <button
        type="button"
        className="text-sm text-[var(--madoc-accent-link)] underline disabled:opacity-50"
        disabled={isLoading}
        onClick={() => {
          if (window.confirm(t('Release this canvas so someone else can work on it?'))) {
            void release({ projectId, taskId, canvasId: subject.id, manifestId: subject.parent?.id });
          }
        }}
      >
        {t('Release canvas')}
      </button>
      {isError ? <ErrorMessage>{t('Could not release this canvas.')}</ErrorMessage> : null}
    </div>
  );
}
