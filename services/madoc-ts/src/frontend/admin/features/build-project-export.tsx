import { getValue } from '@iiif/helpers/i18n';
import deepmerge from 'deepmerge';
import React, { useEffect, useState } from 'react';
import { useMutation, useQueryCache } from 'react-query';
import { useParams } from 'react-router-dom';
import invariant from 'tiny-invariant';
import { ExportResourceRequest } from '../../../extensions/project-export/types';
import { ExportResourceTask } from '../../../gateway/tasks/export-resource-task';
import { FilePreview } from '../../shared/components/FilePreview';
import { RichSelectionGrid } from '../../shared/components/RichSelectionGrid';
import { Stepper, StepperContainer } from '../../shared/components/Stepper';
import { useApi } from '../../shared/hooks/use-api';
import { apiHooks } from '../../shared/hooks/use-api-query';
import { useProjectExports } from '../../shared/hooks/use-project-exports';
import { EmptyState } from '../../shared/layout/EmptyState';
import { getExportRun, isExportRunActive } from '../components/ProjectExportSnippet/export-run';
import { ProjectExportSnippet } from '../components/ProjectExportSnippet/ProjectExportSnippet';
import { useExportBuilder } from '../stores/export-builder';
import { EditExportConfiguration } from './edit-export-configuration';
import { shallow } from 'zustand/shallow';
import { Button, ButtonRow } from '../../shared/navigation/Button';
import { ErrorMessage } from '../../shared/callouts/ErrorMessage';

const POLL_INTERVAL = 3000;

/** Follows a queued export until it settles, so progress, partial results and retries stay current. */
function QueuedExport({ initialTask }: { initialTask: ExportResourceTask }) {
  const taskId = initialTask.id as string;
  const [polling, setPolling] = useState(true);
  const { data, refetch } = apiHooks.getTask(() => [taskId, { detail: true }], {
    refetchInterval: polling ? POLL_INTERVAL : false,
  });
  const task = (data as ExportResourceTask | undefined) || initialTask;
  const isActive = isExportRunActive(getExportRun(task));

  useEffect(() => {
    setPolling(isActive);
  }, [isActive]);

  return <ProjectExportSnippet task={task} taskLink={`/tasks/${taskId}`} onRefresh={refetch} apiDownload />;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong while starting the export.';
}

export function BuildProjectExport() {
  const params = useParams<{ id: string }>();
  const configs = useProjectExports();
  const store = useExportBuilder();
  const cache = useQueryCache();
  const [finishChoice, setFinishChoices] = useState(false);
  const selectedTypes = useExportBuilder(s => Object.keys(s.choices), shallow);
  const allComplete =
    useExportBuilder(
      (s: any) =>
        Object.entries(s.choices).reduce((acc, [, next]) => {
          return acc && (next as any).is_complete;
        }, true),
      shallow
    ) && selectedTypes.length > 0;

  const api = useApi();
  const [generateExport, generateExportStatus] = useMutation(
    async () => {
      const exportPlan: any = {
        canvas: [],
        manifest: [],
        project: [],
      };
      const choices = Object.entries(store.choices).map(([a, b]) => [a, (b as any).config]);
      for (const [plan, planConfig] of choices) {
        const config = configs.find(s => s.type === plan);
        if (config) {
          for (const supported of config.supportedTypes) {
            exportPlan[supported] = exportPlan[supported] ? exportPlan[supported] : [];
            exportPlan[supported].push([plan, planConfig]);
          }
        }
      }

      invariant(params.id);

      const temp = `project-${params.id}-${Date.now()}`;

      const input: Omit<ExportResourceRequest, 'context' | 'subject'> = {
        subjectExports: exportPlan.project || [],
        // Need to sort into these exports.
        exportPlan: exportPlan,
        standalone: false,
        // Need the output.
        output: {
          type: 'zip',
          path: `projects/${params.id}`,
          options: { tempDir: `temp/${temp}` },
          fileName: `${temp}.zip`,
        },
      };

      const { task } = await api.createProjectExport(params.id, {
        label: `Export of ${temp}`,
        request: input,
      });

      if (!task) {
        throw new Error('The server did not return an export task.');
      }

      return task;
    },
    {
      // Lets "Recent exports" show the new job straight away.
      onSuccess: () => cache.invalidateQueries('getTasks'),
    }
  );

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => store.reset(), []);

  const isGenerating = !generateExportStatus.isIdle;
  const isStarting = generateExportStatus.isLoading;
  const hasNoFormats = configs.length === 0;

  return (
    <>
      <StepperContainer>
        <Stepper
          status={finishChoice || isGenerating ? 'done' : 'progress'}
          title="Choose options"
          description="Click to edit selection"
          open={!finishChoice && !isGenerating}
          onClickDescription={() => setFinishChoices(false)}
        >
          {!finishChoice && !isGenerating ? (
            <>
              <p className="mt-0 text-[#555]">
                Choose one or more formats. Each format may ask for settings before it can be included.
              </p>
              {hasNoFormats ? (
                <EmptyState $noMargin $box>
                  No export formats are available for this site.
                </EmptyState>
              ) : (
                <RichSelectionGrid
                  selected={selectedTypes}
                  onSelect={type => {
                    if (selectedTypes.includes(type)) {
                      store.remove(type);
                    } else {
                      const full = configs.find(s => s.type === type);
                      if (full) {
                        let config: any = deepmerge({}, full?.configuration?.defaultValues || {});
                        if (full.supportedContexts?.includes('project_id')) {
                          config.project_id = `urn:madoc:project:${params.id}`;
                        }
                        if (full?.hookConfig) {
                          config = full.hookConfig(
                            { id: Number(params.id), type: 'project' },
                            {
                              config,
                              api,
                            },
                            full?.configuration
                          );
                        }

                        store.add(type, config, !full.configuration);
                      }
                    }
                  }}
                  items={configs.map(item => ({
                    id: item.type,
                    label: item.metadata.label,
                    description: item.metadata.description,
                  }))}
                />
              )}

              <p className="text-[#555]" aria-live="polite">
                {selectedTypes.length === 0
                  ? 'Select at least one format to continue.'
                  : `${selectedTypes.length} ${selectedTypes.length === 1 ? 'format' : 'formats'} selected.`}
              </p>
              <ButtonRow>
                <Button
                  $primary
                  type="button"
                  disabled={selectedTypes.length === 0}
                  onClick={() => setFinishChoices(true)}
                >
                  Close and continue
                </Button>
              </ButtonRow>
            </>
          ) : null}
        </Stepper>

        {configs.map(selected => {
          if (!selectedTypes.includes(selected.type)) {
            return null;
          }

          const choice = store.choices[selected.type];
          const status = selected.configuration && !choice.is_complete ? 'progress' : 'done';
          const isOpen = status !== 'done' && !isGenerating;

          return (
            <Stepper
              status={choice.is_complete ? 'done' : 'progress'}
              title={getValue(selected.metadata.label)}
              description={getValue(selected.metadata.description)}
              onClickDescription={() => (selected.configuration ? store.uncomplete(selected.type) : void 0)}
              open={isOpen}
              key={selected.type}
            >
              {isOpen ? (
                selected.configuration ? (
                  <EditExportConfiguration
                    config={selected}
                    value={choice.config}
                    onUpdate={newValues => {
                      store.configure(selected.type, newValues);
                      store.complete(selected.type);
                    }}
                  />
                ) : (
                  <EmptyState>
                    No configuration options
                    <Button type="button" onClick={() => store.complete(selected.type)}>
                      Save and close
                    </Button>
                  </EmptyState>
                )
              ) : null}
            </Stepper>
          );
        })}

        <Stepper
          status={isGenerating ? 'done' : allComplete ? 'progress' : 'todo'}
          title="Start export"
          description={allComplete ? 'Review and generate' : 'Finish choosing and configuring formats first'}
          open={allComplete && !isGenerating}
        >
          {allComplete && !isGenerating ? (
            <>
              <h4 className="mt-0">Selected formats</h4>
              <ul className="m-0 mb-3 list-none p-0">
                {configs
                  .filter(item => selectedTypes.includes(item.type))
                  .map(item => (
                    <li key={item.type} className="flex flex-wrap items-center gap-2 py-1">
                      <span>{getValue(item.metadata.label)}</span>
                      {item.configuration ? (
                        <button
                          type="button"
                          className="cursor-pointer border-0 bg-transparent p-0 text-[0.9em] text-[#1a4dbf] underline"
                          onClick={() => store.uncomplete(item.type)}
                        >
                          Edit settings<span className="sr-only"> for {getValue(item.metadata.label)}</span>
                        </button>
                      ) : null}
                    </li>
                  ))}
              </ul>
              <FilePreview fileName="config.json" download={false}>
                {{
                  type: 'text',
                  value: JSON.stringify(
                    Object.entries(store.choices).map(([a, b]) => [a, (b as any).config]),
                    null,
                    2
                  ),
                }}
              </FilePreview>

              <ButtonRow>
                <Button $primary type="button" disabled={isStarting} onClick={() => generateExport()}>
                  {isStarting ? 'Starting export…' : 'Generate export'}
                </Button>
                <Button type="button" disabled={isStarting} onClick={() => setFinishChoices(false)}>
                  Change selection
                </Button>
              </ButtonRow>
            </>
          ) : null}
        </Stepper>

        {isGenerating ? (
          <Stepper
            status={generateExportStatus.isError ? 'error' : 'progress'}
            title={
              isStarting
                ? 'Starting export…'
                : generateExportStatus.isError
                  ? 'Export could not be started'
                  : 'Export queued'
            }
            description={
              generateExportStatus.isSuccess ? 'Progress updates here. The export also appears in Recent exports.' : ''
            }
            open={true}
          >
            {isStarting ? (
              <p role="status" className="m-0 text-[#555]">
                Sending your selection to the server…
              </p>
            ) : null}

            {generateExportStatus.isError ? (
              <>
                <ErrorMessage role="alert">{errorMessage(generateExportStatus.error)}</ErrorMessage>
                <ButtonRow>
                  <Button $primary type="button" onClick={() => generateExportStatus.reset()}>
                    Back to review
                  </Button>
                </ButtonRow>
              </>
            ) : null}

            {generateExportStatus.isSuccess && generateExportStatus.data ? (
              <div className="max-w-[640px]">
                <QueuedExport initialTask={generateExportStatus.data as ExportResourceTask} />
                <ButtonRow>
                  <Button type="button" onClick={() => generateExportStatus.reset()}>
                    Create another export
                  </Button>
                </ButtonRow>
              </div>
            ) : null}
          </Stepper>
        ) : null}
      </StepperContainer>
    </>
  );
}
