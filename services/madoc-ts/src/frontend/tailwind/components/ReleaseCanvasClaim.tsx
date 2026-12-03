import React from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from 'react-query';
import { SubjectSnippet } from '../../../extensions/tasks/resolvers/subject-resolver';
import { BaseTask } from '../../../gateway/tasks/base-task';
import { isDraftResourceClaim } from '../../../utility/claim-utilities';
import { ErrorMessage } from '../../shared/callouts/ErrorMessage';
import { useUser } from '../../shared/hooks/use-site';
import { useSiteConfiguration } from '../../site/features/SiteConfigurationContext';
import { useReleaseCanvasClaim } from '../../site/hooks/use-release-canvas-claim';
import { useRouteContext } from '../../site/hooks/use-route-context';
import { useTaskMetadata } from '../../site/hooks/use-task-metadata';

export function ReleaseCanvasClaim({ task, next }: { task: BaseTask; next?: boolean }) {
  const { t } = useTranslation();
  const { projectId } = useRouteContext();
  const { project } = useSiteConfiguration();
  const { subject } = useTaskMetadata<{ subject?: SubjectSnippet }>(task);
  const user = useUser();
  const releaseCanvasClaim = useReleaseCanvasClaim();
  const [release, { isLoading, isError }] = useMutation(releaseCanvasClaim);
  const taskId = task.id;

  if (
    next ||
    !projectId ||
    !taskId ||
    !user ||
    task.assignee?.id !== `urn:madoc:user:${user.id}` ||
    subject?.type !== 'canvas' ||
    project.claimGranularity === 'manifest' ||
    project.contributionMode === 'transcription' ||
    !isDraftResourceClaim(task)
  ) {
    return null;
  }

  return (
    <div className="flex flex-col items-start gap-2 px-2 py-2 border border-t-0 bg-white">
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
