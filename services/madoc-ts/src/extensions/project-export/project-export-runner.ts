import { createWriteStream, promises as fs } from 'fs';
import { basename, join } from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { setTimeout } from 'timers/promises';
import { sql } from 'slonik';
import { config } from '../../config';
import { createPostgresPool } from '../../database/create-postgres-pool';
import { getProjectCollectionId } from '../../database/queries/project-queries';
import type { ApiClient } from '../../gateway/api';
import { gatewayHost } from '../../gateway/api.server';
import { ApiError } from '../../utility/errors/api-error';
import { getSiteApi } from '../../gateway/helpers/get-site-api';
import type { ExportResourceTask } from '../../gateway/tasks/export-resource-task';
import {
  type DerivedExportWork,
  type ExportWork,
  ProjectExportRepository,
  projectExportSiteLock,
  type ProjectExportRun,
  type StagedExportFile,
} from '../../repository/project-export-repository';
import {
  exportArchive,
  exportDirectory,
  exportErrorReport,
  publishExportArchive,
  safeExportPath,
  stageExportFile,
  writeCandidate,
} from './export-artifact';
import { canvasAnnotationExport } from './export-configs/canvas/canvas-annotation-export';
import { canvasApiExport } from './export-configs/canvas/canvas-api-export';
import { canvasModelExport } from './export-configs/canvas/canvas-model-export';
import { ExportFile } from './server-export';
import { writeStandardContributions } from './standard-contributions';
import { standardExportLinks } from './standard-links';
import type { ProjectExportRunState } from './standard-plan';
import { buildStandardSummary, standardSummaryPath } from './standard-summary';
import type { ExportConfig, ExportDataOptions, ExportFileDefinition, SupportedExportResource } from './types';

const batchSize = 48;
// Canvas formats can load and serialise full capture models. Bound that peak per worker.
const concurrency = 2;

const standardCanvasFormats: Record<string, ExportConfig> = {
  [canvasAnnotationExport.type]: canvasAnnotationExport,
  [canvasApiExport.type]: canvasApiExport,
  [canvasModelExport.type]: canvasModelExport,
};

let pool: ReturnType<typeof createPostgresPool> | undefined;
let lockPool: ReturnType<typeof createPostgresPool> | undefined;
let activeRuns = 0;
const waitingRuns: Array<() => void> = [];

async function withExportSlot(run: () => Promise<void>) {
  if (activeRuns > 0) {
    await new Promise<void>(resolve => waitingRuns.push(resolve));
  } else {
    activeRuns++;
  }
  try {
    await run();
  } finally {
    const next = waitingRuns.shift();
    if (next) next();
    else activeRuns--;
  }
}

function getScope(run: ProjectExportRun) {
  const selected = run.request.standard?.manifestIds;
  const collection = run.request.standard?.collectionId;
  if (collection) return { type: 'collection', id: collection };
  if (selected?.length === 1) return { type: 'manifest', id: selected[0] };
  return { type: 'project', id: run.project_id, ...(selected?.length ? { manifest_ids: selected } : {}) };
}

function safeError(error: unknown) {
  const rawStatus =
    error instanceof ApiError
      ? error.response?.status
      : error && typeof error === 'object' && 'status' in error
        ? error.status
        : undefined;
  const status = typeof rawStatus === 'number' ? rawStatus : undefined;
  const rawCode = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  if (status === 401 || status === 403 || rawCode === 'ENOSPC' || rawCode === 'EACCES' || rawCode === 'EROFS') {
    throw error;
  }
  if (status === 404)
    return { code: 'resource_missing', message: 'Madoc could not find this resource.', transient: false };
  if (
    status === 429 ||
    (status !== undefined && status >= 500) ||
    (error instanceof TypeError && error.message === 'fetch failed')
  ) {
    return { code: 'source_unavailable', message: 'An export source was unavailable.', transient: true };
  }
  return { code: 'renderer_failed', message: 'Madoc could not generate this output.', transient: false };
}

function getWorkFormat(run: ProjectExportRun, work: ExportWork) {
  return work.override
    ? ([work.override.format, work.override.config] as const)
    : run.request.exportPlan![work.subject_type][work.format_index]!;
}

async function renderFiles(
  run: ProjectExportRun,
  work: ExportWork,
  api: ApiClient,
  repository: ProjectExportRepository,
  subExport: NonNullable<ExportDataOptions['subExport']>
): Promise<ExportFileDefinition[]> {
  const [format, exportConfig] = getWorkFormat(run, work);
  const subject: SupportedExportResource = { type: work.subject_type, id: work.subject_id };
  const subjectParent: SupportedExportResource | undefined = work.override
    ? { type: work.override.parentType, id: work.parent_id }
    : work.subject_type === 'canvas'
      ? { type: 'manifest', id: work.parent_id }
      : work.subject_type === 'manifest'
        ? { type: 'project', id: work.parent_id }
        : undefined;

  if (format === 'standard-project-metadata') {
    const project = await api.getProject(run.project_id);
    const { id, label, summary, capture_model_id, collection_id, content } = project;
    return [
      ExportFile.json(
        {
          id,
          slug: run.request.projectSlug ?? project.slug,
          label,
          summary,
          capture_model_id,
          collection_id,
          manifest_count: content?.manifests,
          canvas_count: content?.canvases,
        },
        'project-metadata.json',
        true
      ),
    ];
  }
  if (format === 'standard-manifest-metadata') {
    const { items: _items, ...manifest } = (await api.getManifestById(work.subject_id)).manifest;
    if (manifest.source === 'not-found') throw Object.assign(new Error('Manifest not found'), { status: 404 });
    const canvasOrder = await repository.canvasOrder(run.id, work.subject_id);
    const links = run.request.projectSlug
      ? standardExportLinks(gatewayHost, api.getSiteSlug(), run.request.projectSlug)
      : undefined;
    return [
      ExportFile.json(
        {
          ...manifest,
          source_id: manifest.source,
          canvas_order: canvasOrder,
          madoc_url: links?.manifestUrl(work.subject_id),
          iiif_url: links?.manifestIIIFUrl(work.subject_id),
        },
        `manifests/${work.subject_id}/api.json`,
        true
      ),
    ];
  }
  const definition = run.request.standard
    ? standardCanvasFormats[format]
    : api.projectExport.getDefinition(format, run.site_id);
  if (!definition) throw new Error('Unknown export format');
  return (
    (await definition.exportData(subject, {
      api,
      config: exportConfig,
      subjectParent,
      context: run.request.context,
      subExport: run.request.standard ? undefined : subExport,
    })) || []
  );
}

export async function processExportWork(
  run: ProjectExportRun,
  work: ExportWork,
  repository: Pick<ProjectExportRepository, 'success' | 'fail'>,
  render: (subExport: NonNullable<ExportDataOptions['subExport']>) => Promise<StagedExportFile[]>
) {
  const [format, exportConfig] = getWorkFormat(run, work);
  const detail = typeof exportConfig?.format === 'string' ? `:${exportConfig.format}` : '';
  let attempts = 0;
  let files: StagedExportFile[];
  const children: DerivedExportWork[] = [];
  function addChild(format: string, subject: SupportedExportResource, config: Record<string, unknown> = {}) {
    if (children.length >= 1000) throw new Error('The export renderer requested too many additional outputs');
    children.push({ format, config, subject, parentType: work.subject_type });
  }
  for (;;) {
    attempts++;
    try {
      children.length = 0;
      files = await render(addChild);
      break;
    } catch (error) {
      const failure = safeError(error);
      if (failure.transient && attempts < 3) {
        await setTimeout(250 * 2 ** (attempts - 1));
        continue;
      }
      console.warn('Project export item failed', { runId: run.id, workId: work.id, format, error });
      await repository.fail(run.id, work.id, {
        subject: { type: work.subject_type, id: work.subject_id },
        parent_id: work.parent_id || undefined,
        format: `${format}${detail}`,
        stage: 'render',
        code: failure.code,
        attempts,
        message: failure.message,
      });
      return 'failed' as const;
    }
  }

  try {
    if (children.length) await repository.success(run.id, work.id, files, children, work.subject_id);
    else await repository.success(run.id, work.id, files);
    return files.length ? ('succeeded' as const) : ('empty' as const);
  } catch (error) {
    // Multiple renderers can target the same ZIP entry. Preserve the first registered result and disclose the conflict.
    if (!(error instanceof Error) || error.name !== 'UniqueIntegrityConstraintViolationError') throw error;
    await repository.fail(run.id, work.id, {
      subject: { type: work.subject_type, id: work.subject_id },
      parent_id: work.parent_id || undefined,
      format: `${format}${detail}`,
      stage: 'render',
      code: 'duplicate_path',
      attempts,
      message: 'Another output already used this path in the archive.',
    });
    return 'failed' as const;
  }
}

async function* errorLines(runId: string, repository: ProjectExportRepository) {
  let cursor = 0;
  for (;;) {
    const rows = await repository.errors(runId, cursor, batchSize);
    if (!rows.length) return;
    for (const row of rows) {
      cursor = row.id;
      yield `${JSON.stringify(row.error)}\n`;
    }
  }
}

async function* archiveEntries(runId: string, repository: ProjectExportRepository) {
  let cursor = '';
  for (;;) {
    const files = await repository.files(runId, cursor, batchSize);
    if (!files.length) return;
    for (const file of files) {
      cursor = file.path;
      yield { path: file.path, disk_path: join(exportDirectory, file.disk_path) };
    }
  }
}

async function verifyStagedFiles(run: ProjectExportRun, repository: ProjectExportRepository) {
  let cursor = '';
  for (;;) {
    const files = await repository.files(run.id, cursor, batchSize);
    if (!files.length) return;
    cursor = files[files.length - 1]!.path;
    const missing = new Map<number, ExportWork>();
    await Promise.all(
      files.map(async file => {
        const stats = await fs.stat(join(exportDirectory, file.disk_path)).catch((error: NodeJS.ErrnoException) => {
          if (error.code === 'ENOENT') return undefined;
          throw error;
        });
        if (!stats?.isFile()) missing.set(file.id, file);
      })
    );
    for (const work of missing.values()) {
      const [format, config] = getWorkFormat(run, work);
      await repository.missing(run.id, work.id, {
        subject: { type: work.subject_type, id: work.subject_id },
        parent_id: work.parent_id || undefined,
        format: typeof config?.format === 'string' ? `${format}:${config.format}` : format,
        stage: 'verify',
        code: 'output_missing',
        attempts: 1,
        message: 'An expected output was missing from export storage.',
      });
    }
  }
}

export async function runProjectExport(
  task: ExportResourceTask & { id: string },
  taskApi: ApiClient,
  resumingAfterStall = false
) {
  const [request, { siteId, userId }] = task.parameters;
  const runId = request.runId!;
  const renderConcurrency = resumingAfterStall ? 1 : concurrency;
  if (task.status === 3) return;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(runId)) throw new Error('Invalid export run identifier');
  pool ||= createPostgresPool(config.postgres);
  const postgres = config.postgres;
  lockPool ||= createPostgresPool(typeof postgres === 'string' ? postgres : { ...postgres, postgres_pool_size: 1 });
  let ran = false;
  do {
    await withExportSlot(() =>
      lockPool!.connect(async db => {
        const repository = new ProjectExportRepository(pool!);
        const eligible = await repository.get(runId);
        if (
          !eligible ||
          eligible.site_id !== siteId ||
          eligible.user_id !== userId ||
          task.subject !== `urn:madoc:project:${eligible.project_id}`
        ) {
          throw new Error('Project exports must be requested from Project administration');
        }
        // Only one export per site can render at a time. PostgreSQL releases this lock on worker death.
        const locked = await db.oneFirst<boolean>(
          sql`select pg_try_advisory_lock(${projectExportSiteLock}, ${siteId})`
        );
        if (!locked) return;
        ran = true;
        try {
          const run = await repository.attach(runId, task.id);
          if (!run) throw new Error('This project export request already has a task');
          if (run.staging_released_at) throw new Error('The recovery window for this export has expired');
          if (task.status === 0 && !run.started_at) await taskApi.acceptTask(task.id);
          const priorRun = run.retry_of ? await repository.get(run.retry_of) : undefined;
          const retryOf = priorRun?.task_id ?? undefined;
          async function progress(
            phase: ProjectExportRunState['phase'],
            stats: Awaited<ReturnType<ProjectExportRepository['stats']>>
          ) {
            const artifactReady = phase === 'ready' || phase === 'partial';
            const state: ProjectExportRunState = {
              phase,
              total: stats.expected,
              completed: stats.succeeded + stats.empty + stats.failed,
              failed: stats.failed,
              artifactReady,
              retryOf,
            };
            await taskApi.updateTask(task.id, {
              status: artifactReady ? 3 : phase === 'failed' ? -1 : 2,
              status_text:
                phase === 'partial'
                  ? 'Completed with errors'
                  : phase === 'ready'
                    ? 'Completed'
                    : phase === 'packaging'
                      ? 'Packaging'
                      : phase === 'failed'
                        ? 'Failed'
                        : 'Exporting',
              state: { exportRun: state, didError: stats.failed > 0, empty: artifactReady && stats.succeeded === 0 },
            });
          }

          if (run.finished_at) {
            const stats = await repository.stats(run.id);
            await progress(stats.failed ? 'partial' : 'ready', stats);
            return;
          }
          await repository.prepare(run);
          const startedAt = run.started_at ?? (await repository.get(run.id))?.started_at;
          const started = new Date(startedAt!);
          const stats = await repository.stats(run.id);
          if (!run.request.standard) Object.assign(stats, await repository.stats(run.id));
          await progress('exporting', stats);
          const completed = () => stats.succeeded + stats.empty + stats.failed;
          let lastMemorySample = completed();
          function logMemory(phase: string) {
            const { rss, heapUsed } = process.memoryUsage();
            console.info('Project export worker memory', {
              runId,
              phase,
              completed: completed(),
              total: stats.expected,
              rssMiB: Math.round(rss / 1048576),
              heapMiB: Math.round(heapUsed / 1048576),
            });
          }
          logMemory('exporting');
          const siteApi = await getSiteApi(taskApi, { siteId, userId }, true);
          try {
            for (;;) {
              const pending = await repository.pending(run.id, batchSize);
              if (!pending.length) break;
              // Keep requests bounded. The shared work ledger commits each renderer's result before progress advances.
              for (let offset = 0; offset < pending.length; offset += renderConcurrency) {
                const results = await Promise.allSettled(
                  pending.slice(offset, offset + renderConcurrency).map(work =>
                    processExportWork(run, work, repository, async subExport => {
                      if (getWorkFormat(run, work)[0] === 'standard-contributions') {
                        return [await writeStandardContributions(pool!, run, work)];
                      }
                      const files = await renderFiles(run, work, siteApi, repository, subExport);
                      const staged: StagedExportFile[] = [];
                      for (const [index, file] of files.entries()) {
                        const path = safeExportPath(file.path);
                        if (
                          (run.request.standard && path === standardSummaryPath) ||
                          ['export-metadata.json', 'errors.jsonl', 'README-errors.txt', 'README.txt'].includes(path)
                        ) {
                          throw new Error('This path is reserved by the project export');
                        }
                        staged.push(await stageExportFile(run.id, work.id, index, file));
                      }
                      return staged;
                    })
                  )
                );
                for (const result of results) {
                  if (result.status === 'rejected') throw result.reason;
                  stats[result.value]++;
                }
              }
              if (!run.request.standard) Object.assign(stats, await repository.stats(run.id));
              await progress('exporting', stats);
              if (completed() - lastMemorySample >= 1000) {
                logMemory('exporting');
                lastMemorySample = completed();
              }
            }

            await progress('packaging', stats);
            logMemory('packaging');
            await verifyStagedFiles(run, repository);
            Object.assign(stats, await repository.stats(run.id));
            const projectSlug = run.request.projectSlug ?? `project-${run.project_id}`;
            const root = basename(run.request.output.type === 'zip' ? run.request.output.fileName : 'export', '.zip');
            const extra: StagedExportFile[] = [];
            const finished = new Date().toISOString();
            if (run.request.standard) {
              const links = standardExportLinks(gatewayHost, siteApi.getSiteSlug(), projectSlug);
              const project = await pool!.maybeOne(getProjectCollectionId({ projectId: run.project_id }, siteId));
              const inventory = await repository.scopeInventory(run.id);
              const summary = await buildStandardSummary(repository, run.id, { id: run.project_id, slug: projectSlug });
              extra.push(await stageExportFile(run.id, 0, 2, ExportFile.json(summary, standardSummaryPath, true)));
              extra.push(
                await stageExportFile(
                  run.id,
                  0,
                  0,
                  ExportFile.json(
                    {
                      format: 'madoc-standard-export',
                      version: 1,
                      run_id: run.id,
                      project_id: run.project_id,
                      project_slug: projectSlug,
                      site_url: links?.siteUrl,
                      project_url: links?.projectUrl,
                      project_iiif_collection_url: project?.collection_id
                        ? links?.collectionUrl(project.collection_id)
                        : undefined,
                      consistency: 'observation-window',
                      scope: { ...getScope(run), ...inventory },
                      publication: 'published',
                      started_at: started.toISOString(),
                      finished_at: finished,
                      status: stats.failed ? 'partial' : 'complete',
                      include_contributions: !!run.request.standard.includeContributions,
                      counts: stats,
                      ...(priorRun
                        ? {
                            retry_of: priorRun.id,
                            inherited_observation: {
                              started_at: priorRun.started_at,
                              finished_at: priorRun.finished_at,
                            },
                          }
                        : {}),
                    },
                    'export-metadata.json',
                    true
                  )
                )
              );
            }
            if (stats.failed) {
              await writeCandidate(exportErrorReport(run.id), candidate =>
                pipeline(Readable.from(errorLines(run.id, repository)), createWriteStream(candidate))
              );
              extra.push({ path: 'errors.jsonl', disk_path: join(run.id, 'errors.jsonl') });
              extra.push(
                await stageExportFile(
                  run.id,
                  0,
                  1,
                  ExportFile.text(
                    `This export is partial. ${stats.failed} output(s) failed. See errors.jsonl for details.\n`,
                    'README-errors.txt'
                  )
                )
              );
            } else if (!stats.succeeded && !run.request.standard) {
              extra.push(
                await stageExportFile(
                  run.id,
                  0,
                  1,
                  ExportFile.text('No files were generated for the selected export options.\n', 'README.txt')
                )
              );
            }

            async function* entries() {
              for (const file of extra) yield { path: file.path, disk_path: join(exportDirectory, file.disk_path) };
              yield* archiveEntries(run!.id, repository);
            }
            await publishExportArchive(exportArchive(run.id), entries(), safeExportPath(root), started);
            await repository.finish(run.id);
            await progress(stats.failed ? 'partial' : 'ready', stats);
          } finally {
            siteApi.dispose();
          }
        } finally {
          await db.query(sql`select pg_advisory_unlock(${projectExportSiteLock}, ${siteId})`);
        }
      })
    );
    if (!ran) await setTimeout(1000);
  } while (!ran);
}
