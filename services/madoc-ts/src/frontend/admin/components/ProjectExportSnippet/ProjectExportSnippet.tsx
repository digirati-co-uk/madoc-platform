import React, { useState } from 'react';
import { useMutation, useQueryCache } from 'react-query';
import { ExportResourceTask } from '../../../../gateway/tasks/export-resource-task';
import { createDownload } from '../../../../utility/create-download';
import { TimeAgo } from '../../../shared/atoms/TimeAgo';
import { RootStatistics } from '../../../shared/components/RootStatistics';
import { useOptionalApi } from '../../../shared/hooks/use-api';
import { Button } from '../../../shared/navigation/Button';
import { HrefLink } from '../../../shared/utility/href-link';
import { ExportRunStatus } from './ExportRunStatus';
import {
  ExportRunView,
  getExportFailureReason,
  getExportProjectId,
  getExportRun,
  isStandardExport,
} from './export-run';

interface ProjectExportSnippetProps {
  task: ExportResourceTask;
  flex?: boolean;
  taskLink?: string;

  onDownload?: (output: any) => void;

  apiDownload?: boolean;
  allowRemove?: boolean;
  onRefresh?: () => void;
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function ProjectExportSnippet({
  task,
  flex,
  taskLink,
  onDownload,
  apiDownload,
  allowRemove,
  onRefresh,
}: ProjectExportSnippetProps) {
  const output = task.parameters[0].output;
  const zipFileName = output && output.type === 'zip' ? output.fileName : undefined;
  const api = useOptionalApi();
  const cache = useQueryCache();
  const [legacyDownloadError, setLegacyDownloadError] = useState<string | undefined>();
  const tags = Object.keys(task.parameters[0].exportPlan || {}).flatMap(r =>
    ((task.parameters[0].exportPlan || {}) as any)[r].map((entry: any) => entry[0])
  );
  // The standard plan repeats a format per level; show each once.
  const uniqueTags = Array.from(new Set<string>(tags));

  // Jobs created by the export run workflow report progress in `state.exportRun`. Anything else is a legacy job.
  const exportRun = getExportRun(task);
  const isRunJob = !!exportRun || isStandardExport(task);
  const run: ExportRunView | undefined =
    exportRun || (isRunJob ? { phase: 'queued', completed: 0, total: 0, failed: 0, artifactReady: false } : undefined);
  const projectId = getExportProjectId(task);
  const taskId = task.id;

  // Legacy only. Jobs with an export run must never be completed by hand.
  const [manuallyComplete, manualStatus] = useMutation(
    async () => {
      return api?.updateTask(task.id!, { status: 3, status_text: 'complete (manually)' });
    },
    { onSuccess: onRefresh }
  );

  // A retry is queued as a new task; this one keeps its result.
  const [retryFailed, retryStatus] = useMutation(
    async () => {
      if (!api || !taskId || projectId === undefined) {
        throw new Error('Cannot retry this export');
      }
      return api.retryProjectExport(`${projectId}`, taskId);
    },
    {
      onSuccess: async () => {
        await cache.invalidateQueries('getTasks');
        onRefresh?.();
      },
    }
  );
  const retriedTaskId = retryStatus.data?.task?.id;
  const [removeExport, removal] = useMutation(
    async () => {
      if (!api || !taskId || projectId === undefined) throw new Error('Cannot remove this export');
      await api.removeProjectExport(String(projectId), taskId);
    },
    { onSuccess: onRefresh }
  );

  const onDownloadButton = () => {
    setLegacyDownloadError(undefined);
    if (onDownload) {
      onDownload(output);
    }
    if (apiDownload && api && output.type === 'zip') {
      api
        .getStorageRaw(`export`, `${output.path}/${output.fileName}`, false)
        .then(r => r.blob())
        .then(blob => createDownload(blob, output.fileName, 'application/zip' as any))
        .catch(() => setLegacyDownloadError('The download failed. Try again, or check that the export still exists.'));
    }
  };

  const canUseApi = !!api && projectId !== undefined && !!taskId;
  const downloadUrl = canUseApi ? api.getProjectExportDownloadUrl(String(projectId), taskId) : undefined;
  const errorsUrl = canUseApi ? api.getProjectExportErrorsUrl(String(projectId), taskId) : undefined;
  const isRetrying = retryStatus.status === 'loading';
  const canRetry = !!run && (run.phase === 'partial' || run.phase === 'failed') && canUseApi;
  const canRemove = allowRemove && canUseApi && (task.status === -1 || task.status === 3);
  const removeAction = canRemove ? (
    <Button
      type="button"
      disabled={removal.isLoading || removal.isSuccess || isRetrying || manualStatus.isLoading}
      onClick={() => {
        const message = task.parameters[0].runId
          ? 'Remove this export and delete its downloads?'
          : 'Remove this export from the project list?';
        if (window.confirm(message)) void removeExport();
      }}
    >
      {removal.isLoading ? 'Removing…' : 'Remove export'}
    </Button>
  ) : null;
  const removeError = removal.error ? (
    <p className="m-0 text-[0.9em] text-red-800" role="alert">
      {errorText(removal.error, 'Could not remove this export.')}
    </p>
  ) : null;
  const failureReason = run?.phase === 'failed' ? getExportFailureReason(task) : undefined;
  const showErrorReport = !!run && run.artifactReady && !!errorsUrl && (run.phase === 'partial' || run.failed > 0);

  return (
    <article
      aria-label={task.name}
      className={
        flex
          ? 'flex flex-col gap-3 border-b border-[#e5e5e5] bg-white p-[1em] last:border-b-0 sm:flex-row sm:justify-between sm:gap-6'
          : 'flex flex-col gap-3 rounded-[5px] border border-[#cdcdcd] bg-white p-[1em] shadow-[0_4px_10px_0_rgba(0,0,0,0.06)]'
      }
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h4 className="m-0 break-words text-[1.1em] font-normal">{task.name}</h4>
          {taskLink ? (
            <span className="text-[0.9em]">
              <HrefLink href={taskLink}>View task</HrefLink>
            </span>
          ) : null}
        </div>
        <div className="text-[0.9em] text-[#595959]">
          {task.creator?.name}{' '}
          {task.created_at || task.modified_at ? (
            <TimeAgo date={new Date(task.created_at || task.modified_at || 0)} />
          ) : null}
        </div>
        {uniqueTags.length ? (
          <ul className="m-0 mt-2 flex list-none flex-wrap gap-1 p-0 text-[0.8em]">
            {uniqueTags.map(tag => (
              <li
                key={tag}
                className="whitespace-nowrap rounded-[3px] border border-[#999] bg-white px-[0.5em] py-[0.2em] text-[#555]"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
        {run ? (
          <div className="mt-2 min-w-[100px]">
            <ExportRunStatus run={run} small={flex} />
            {failureReason ? (
              <p className="m-0 mt-1 whitespace-pre-wrap break-words text-[0.9em] text-red-800">
                Reason: {failureReason}
              </p>
            ) : null}
          </div>
        ) : task.root_statistics && task.status !== 3 ? (
          <div className="mt-2 min-w-[100px]">
            <RootStatistics {...task.root_statistics} />
          </div>
        ) : null}
      </div>

      {run ? (
        <div className="flex flex-col gap-2 sm:items-end sm:self-center">
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {run.artifactReady && downloadUrl ? (
              <div className="flex max-w-full items-center rounded-[3px] bg-[#ddd]">
                {zipFileName ? <span className="min-w-0 break-all px-[0.5em] text-[0.9em]">{zipFileName}</span> : null}
                <Button as="a" href={downloadUrl} $primary>
                  {run.phase === 'partial' ? 'Download partial export' : 'Download'}
                </Button>
              </div>
            ) : null}
            {showErrorReport ? (
              <Button as="a" href={errorsUrl}>
                Download error report
              </Button>
            ) : null}
            {canRetry ? (
              <Button
                type="button"
                $primary={!run.artifactReady}
                disabled={isRetrying || !!retriedTaskId || removal.isLoading || removal.isSuccess}
                onClick={() => retryFailed()}
              >
                {isRetrying
                  ? 'Retrying…'
                  : retriedTaskId
                    ? 'Retry queued'
                    : run.phase === 'partial'
                      ? 'Retry failed items'
                      : 'Retry export'}
              </Button>
            ) : null}
            {removeAction}
          </div>
          {retriedTaskId ? (
            <p role="status" className="m-0 text-[0.9em]">
              Retry queued as a new export. <HrefLink href={`/tasks/${retriedTaskId}`}>Follow the retry</HrefLink>
            </p>
          ) : null}
          {retryStatus.error ? (
            <p className="m-0 text-[0.9em] text-red-800" role="alert">
              {errorText(retryStatus.error, 'Could not retry this export.')}
            </p>
          ) : null}
          {removeError}
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:items-end sm:self-center">
          {task.status !== 3 && (
            <Button
              type="button"
              $primary
              disabled={manualStatus.isLoading || removal.isLoading || removal.isSuccess}
              onClick={() => manuallyComplete()}
            >
              {manualStatus.status === 'loading' ? 'Updating…' : 'Manually complete'}
            </Button>
          )}
          {output && output.type === 'zip' && (onDownload || (apiDownload && api)) ? (
            <div className="flex max-w-full items-center rounded-[3px] bg-[#ddd]">
              <span className="min-w-0 flex-1 break-all px-[0.5em] text-[0.9em]">{output.fileName}</span>
              <Button type="button" $primary onClick={onDownloadButton}>
                Download
              </Button>
            </div>
          ) : null}
          {removeAction}
          {removeError}
          {manualStatus.error ? (
            <p className="m-0 text-[0.9em] text-red-800" role="alert">
              {errorText(manualStatus.error, 'Could not update the task.')}
            </p>
          ) : null}
          {legacyDownloadError ? (
            <p className="m-0 text-[0.9em] text-red-800" role="alert">
              {legacyDownloadError}
            </p>
          ) : null}
        </div>
      )}
    </article>
  );
}
