import React from 'react';
import { useMutation } from 'react-query';
import { ExportResourceTask } from '../../../../gateway/tasks/export-resource-task';
import { createDownload } from '../../../../utility/create-download';
import { TimeAgo } from '../../../shared/atoms/TimeAgo';
import { RootStatistics } from '../../../shared/components/RootStatistics';
import { useOptionalApi } from '../../../shared/hooks/use-api';
import { Button } from '../../../shared/navigation/Button';
import { HrefLink } from '../../../shared/utility/href-link';
import { ExportRunStatus } from './ExportRunStatus';
import { ExportRunView, getExportProjectId, getExportRun, isStandardExport } from './export-run';

interface ProjectExportSnippetProps {
  task: ExportResourceTask;
  flex?: boolean;
  taskLink?: string;

  onDownload?: (output: any) => void;

  apiDownload?: boolean;
  onRefresh?: () => void;
}

export function ProjectExportSnippet({
  task,
  flex,
  taskLink,
  onDownload,
  apiDownload,
  onRefresh,
}: ProjectExportSnippetProps) {
  const output = task.parameters[0].output;
  const zipFileName = output && output.type === 'zip' ? output.fileName : undefined;
  const api = useOptionalApi();
  const tags = Object.keys(task.parameters[0].exportPlan || {}).flatMap(r =>
    ((task.parameters[0].exportPlan || {}) as any)[r].map((entry: any) => entry[0])
  );

  // Jobs created by the export run workflow report progress in `state.exportRun`. Anything else is a legacy job.
  const exportRun = getExportRun(task);
  const isRunJob = !!exportRun || isStandardExport(task);
  const run: ExportRunView | undefined =
    exportRun || (isRunJob ? { phase: 'queued', completed: 0, total: 0, failed: 0, artifactReady: false } : undefined);
  const projectId = getExportProjectId(task);
  const taskId = task.id;

  // Legacy only. Jobs with an export run must never be completed by hand.
  const [manuallyComplete] = useMutation(
    async () => {
      return api?.updateTask(task.id!, { status: 3, status_text: 'complete (manually)' });
    },
    { onSuccess: onRefresh }
  );

  const [retryFailed, retryStatus] = useMutation(
    async () => {
      if (!api || !taskId || projectId === undefined) {
        throw new Error('Cannot retry this export');
      }
      return api.retryProjectExport(`${projectId}`, taskId);
    },
    { onSuccess: onRefresh }
  );

  const onDownloadButton = () => {
    if (onDownload) {
      onDownload(output);
    }
    if (apiDownload && api && output.type === 'zip') {
      api.getStorageRaw(`export`, `${output.path}/${output.fileName}`, false).then(r => {
        r.blob().then(blob => createDownload(blob, output.fileName, 'application/zip' as any));
      });
    }
  };

  const canUseApi = !!api && projectId !== undefined && !!taskId;
  const downloadUrl = canUseApi ? api.getProjectExportDownloadUrl(String(projectId), taskId) : undefined;
  const errorsUrl = canUseApi ? api.getProjectExportErrorsUrl(String(projectId), taskId) : undefined;
  const actionError = retryStatus.error;

  return (
    <div
      className={
        flex
          ? 'flex justify-between bg-white p-[1em] [container-type:inline-size]'
          : 'rounded-[5px] border border-[#cdcdcd] bg-white p-[1em] shadow-[0_4px_10px_0_rgba(0,0,0,0.06)] [container-type:inline-size]'
      }
    >
      <div className="grid grid-cols-[1fr_auto] gap-x-[1em] [grid-template-areas:'title_action'_'subtitle_action'_'progress_progress']">
        <div className="text-[1.1em] [grid-area:title]">{task.name}</div>
        <div className="text-[0.9em] text-[#666] [grid-area:subtitle]">
          {task.creator?.name}{' '}
          {task.created_at || task.modified_at ? (
            <TimeAgo date={new Date(task.created_at || task.modified_at || 0)} />
          ) : null}
        </div>
        {taskLink ? (
          <div className="self-center text-[0.9em] [grid-area:action]">
            <HrefLink href={taskLink}>view task</HrefLink>
          </div>
        ) : null}
        {run ? (
          <div className="min-w-[100px] [grid-area:progress]">
            <ExportRunStatus run={run} small={flex} />
          </div>
        ) : task.root_statistics && task.status !== 3 ? (
          <div className={`min-w-[100px] [grid-area:progress] ${flex ? 'text-[0.5em]' : ''}`}>
            <RootStatistics {...task.root_statistics} />
          </div>
        ) : null}
      </div>
      {tags.length ? (
        <div className="z-[1] my-[0.5em] flex max-w-[400px] flex-nowrap overflow-hidden rounded-[5px] text-[0.8em] hover:overflow-visible">
          {tags.map(tag => (
            <div
              key={tag}
              className="m-[0.2em] self-center whitespace-nowrap rounded-[3px] border border-[#999] bg-white px-[0.5em] py-[0.2em] text-[#555]"
            >
              {tag}
            </div>
          ))}
        </div>
      ) : null}

      {run ? (
        <div className="flex flex-col items-end gap-2 self-center">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {run.artifactReady && downloadUrl ? (
              <div className="flex place-self-center rounded-[3px] bg-[#ddd]">
                {zipFileName ? <div className="self-center px-[0.5em] text-[0.9em]">{zipFileName}</div> : null}
                <Button as="a" href={downloadUrl} $primary>
                  {run.phase === 'partial' ? 'Download partial export' : 'Download'}
                </Button>
              </div>
            ) : null}
            {run.artifactReady && errorsUrl && (run.phase === 'partial' || run.failed > 0) ? (
              <Button as="a" href={errorsUrl}>
                Error report
              </Button>
            ) : null}
            {(run.phase === 'partial' || run.phase === 'failed') && canUseApi ? (
              <Button $primary disabled={retryStatus.status === 'loading'} onClick={() => retryFailed()}>
                {retryStatus.status === 'loading'
                  ? 'Retrying…'
                  : run.phase === 'partial'
                    ? 'Retry failed items'
                    : 'Retry export'}
              </Button>
            ) : null}
          </div>
          {actionError ? (
            <div className="text-[0.85em] text-red-700" role="alert">
              {actionError instanceof Error ? actionError.message : 'Something went wrong'}
            </div>
          ) : null}
        </div>
      ) : (
        <>
          {task.status !== 3 && (
            <Button $primary onClick={() => manuallyComplete()}>
              Manually complete
            </Button>
          )}
          {output && output.type === 'zip' && (onDownload || (apiDownload && api)) ? (
            <div className="flex place-self-center rounded-[3px] bg-[#ddd]">
              <div className="flex-1 self-center px-[0.5em] text-[0.9em]">{output.fileName}</div>
              <Button $primary onClick={onDownloadButton}>
                Download
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
