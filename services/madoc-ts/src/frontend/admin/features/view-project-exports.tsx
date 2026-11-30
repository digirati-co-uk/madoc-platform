import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { ExportResourceTask } from '../../../gateway/tasks/export-resource-task';
import { apiHooks } from '../../shared/hooks/use-api-query';
import { Button, ButtonRow } from '../../shared/navigation/Button';
import { HrefLink } from '../../shared/utility/href-link';
import { getExportRun, isExportRunActive } from '../components/ProjectExportSnippet/export-run';
import { ProjectExportSnippet } from '../components/ProjectExportSnippet/ProjectExportSnippet';

const POLL_INTERVAL = 4000;

export interface ViewProjectExportsProps {
  /** Hide the link to the export builder (used when already on the export tab). */
  hideCreate?: boolean;
  title?: string;
}

export function ViewProjectExports({ hideCreate, title = 'Project exports' }: ViewProjectExportsProps) {
  const { id } = useParams<{ id: string }>();
  const [polling, setPolling] = useState(false);

  const { data, refetch } = apiHooks.getTasks(
    () => [0, { all: true, type: 'export-resource-task', subject: `urn:madoc:project:${id}`, detail: true }],
    { refetchInterval: polling ? POLL_INTERVAL : false }
  );

  const tasks = (data?.tasks || []) as ExportResourceTask[];
  const hasActiveRun = tasks.some(task => isExportRunActive(getExportRun(task)));

  // Only poll while a job is still moving; legacy jobs keep their previous behaviour.
  useEffect(() => {
    setPolling(hasActiveRun);
  }, [hasActiveRun]);

  return (
    <div>
      <h4>{title}</h4>
      {tasks.map(task => (
        <ProjectExportSnippet
          key={task.id}
          taskLink={`/tasks/${task.id}`}
          onRefresh={refetch}
          task={task}
          apiDownload
          flex
        />
      ))}
      {hideCreate ? null : (
        <ButtonRow>
          <Button $primary as={HrefLink} href={`export`}>
            Create new export
          </Button>
        </ButtonRow>
      )}
    </div>
  );
}
