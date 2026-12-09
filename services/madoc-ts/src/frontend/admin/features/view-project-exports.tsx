import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { ExportResourceTask } from '../../../gateway/tasks/export-resource-task';
import { apiHooks } from '../../shared/hooks/use-api-query';
import { Button, ButtonRow, SmallButton } from '../../shared/navigation/Button';
import { HrefLink } from '../../shared/utility/href-link';
import { getExportRun, isExportRunActive, visibleProjectExports } from '../components/ProjectExportSnippet/export-run';
import { ProjectExportSnippet } from '../components/ProjectExportSnippet/ProjectExportSnippet';

const POLL_INTERVAL = 4000;
const INITIAL_COUNT = 5;

export interface ViewProjectExportsProps {
  /** Hide the link to the export builder (used when already on the export tab). */
  hideCreate?: boolean;
  title?: string;
}

export function ViewProjectExports({ hideCreate, title = 'Project exports' }: ViewProjectExportsProps) {
  const { id } = useParams<{ id: string }>();
  const [showAll, setShowAll] = useState(false);
  const [polling, setPolling] = useState(false);

  const { data, refetch, status, isFetching } = apiHooks.getTasks(
    () => [0, { all: true, type: 'export-resource-task', subject: `urn:madoc:project:${id}`, detail: true }],
    { refetchInterval: polling ? POLL_INTERVAL : false }
  );

  const tasks = useMemo(() => visibleProjectExports((data?.tasks || []) as ExportResourceTask[]), [data]);
  const visibleTasks = showAll ? tasks : tasks.slice(0, INITIAL_COUNT);
  const hasActiveRun = tasks.some(task => isExportRunActive(getExportRun(task)));

  // Only poll while a job is still moving; legacy jobs keep their previous behaviour.
  useEffect(() => {
    setPolling(hasActiveRun);
  }, [hasActiveRun]);

  const hiddenCount = tasks.length - visibleTasks.length;

  return (
    <section aria-labelledby="project-exports-heading" aria-busy={status === 'loading'}>
      <h3 id="project-exports-heading">{title}</h3>
      {status === 'loading' ? <p className="text-[#555]">Loading exports…</p> : null}
      {status === 'error' ? (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-red-800">
          <span>Could not load the exports for this project.</span>
          <SmallButton type="button" disabled={isFetching} onClick={() => refetch()}>
            Try again
          </SmallButton>
        </div>
      ) : null}
      {status === 'success' && tasks.length === 0 ? (
        <p className="text-[#555]">
          No exports have been created for this project yet.{' '}
          {hideCreate ? 'Start one above.' : 'Create one to download its content.'}
        </p>
      ) : null}
      {visibleTasks.length ? (
        <div className="rounded-[5px] border border-[#e5e5e5]">
          {visibleTasks.map(task => (
            <ProjectExportSnippet
              key={task.id}
              taskLink={`/tasks/${task.id}`}
              onRefresh={refetch}
              task={task}
              apiDownload
              allowRemove
              flex
            />
          ))}
        </div>
      ) : null}
      {tasks.length > INITIAL_COUNT ? (
        <div className="mt-2">
          <SmallButton type="button" aria-expanded={showAll} onClick={() => setShowAll(value => !value)}>
            {showAll ? 'Show fewer exports' : `Show ${hiddenCount} older ${hiddenCount === 1 ? 'export' : 'exports'}`}
          </SmallButton>
        </div>
      ) : null}
      {hideCreate ? null : (
        <ButtonRow>
          <Button $primary as={HrefLink} href={`export`}>
            Create new export
          </Button>
        </ButtonRow>
      )}
    </section>
  );
}
