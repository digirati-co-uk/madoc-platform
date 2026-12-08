import { randomUUID } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import { sql } from 'slonik';
import { getProject } from '../../database/queries/project-queries';
import { exportArchive, exportErrorReport } from '../../extensions/project-export/export-artifact';
import {
  type ProjectExportCreateInput,
  STANDARD_EXPORT_PRESET,
  standardExportPlan,
} from '../../extensions/project-export/standard-plan';
import type { ExportPlan, ExportResourceRequest } from '../../extensions/project-export/types';
import { api } from '../../gateway/api.server';
import * as exportResourceTask from '../../gateway/tasks/export-resource-task';
import { projectExportSiteLock, ProjectExportRepository } from '../../repository/project-export-repository';
import type { RouteMiddleware, ServerContext } from '../../types/route-middleware';
import { NotFound } from '../../utility/errors/not-found';
import { RequestError } from '../../utility/errors/request-error';
import { parseProjectId } from '../../utility/parse-project-id';
import { userWithScope } from '../../utility/user-with-scope';

type ProjectExportParams = { id: string; taskId: string };

async function getProjectExportContext(context: ServerContext<{ id: string }>) {
  const auth = userWithScope(context, ['site.admin']);
  const project = await context.connection.maybeOne(getProject(parseProjectId(context.params.id), auth.siteId));
  if (!project) throw new NotFound();
  const siteApi = api.asUser({ siteId: auth.siteId, userId: auth.id, userName: auth.name }, {}, true);
  context.disposableApis.push(siteApi);
  return { auth, project, siteApi, repository: new ProjectExportRepository(context.connection) };
}

function validId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2147483647;
}

function validatePlan(value: unknown): ExportPlan {
  if (!value || typeof value !== 'object') throw new RequestError('Select at least one export format');
  const plan: ExportPlan = { project: [], manifest: [], canvas: [] };
  for (const level of ['project', 'manifest', 'canvas'] as const) {
    const group = (value as Partial<ExportPlan>)[level];
    if (group === undefined) continue;
    if (
      !Array.isArray(group) ||
      group.length > 40 ||
      !group.every(
        entry => Array.isArray(entry) && typeof entry[0] === 'string' && entry[1] && typeof entry[1] === 'object'
      )
    )
      throw new RequestError('Invalid export plan');
    plan[level] = group;
  }
  if (!plan.project.length && !plan.manifest.length && !plan.canvas.length) {
    throw new RequestError('Select at least one export format');
  }
  return plan;
}

async function scheduleProjectExport(
  context: ServerContext<{ id: string }>,
  services: Awaited<ReturnType<typeof getProjectExportContext>>,
  request: Omit<ExportResourceRequest, 'runId' | 'output' | 'subject' | 'context'>,
  title: string,
  summary?: string,
  retryOf?: { id: string; taskId: string }
) {
  const { auth, project, siteApi, repository } = services;
  const runId = randomUUID();
  const subject = { type: 'project' as const, id: project.id };
  const projectSlug = request.projectSlug ?? project.slug ?? `project-${project.id}`;
  const slug =
    projectSlug
      .replace(/[^\w-]+/gu, '-')
      .replace(/^-+/, '')
      .slice(0, 60)
      .replace(/-+$/, '') || `project-${project.id}`;
  const date = new Date().toISOString().slice(0, 10);
  const output: ExportResourceRequest['output'] = {
    type: 'zip',
    path: `projects/${project.id}`,
    fileName: `${date}-${slug}.zip`,
    options: { tempDir: `project-runs/${runId}` },
  };
  const fullRequest = { ...request, subject, context: subject, output, runId, projectSlug };
  await repository.register(runId, auth.siteId, project.id, auth.id, fullRequest, retryOf?.id);
  const task = await siteApi.newTask(
    exportResourceTask.createTask(fullRequest, auth.id, auth.siteId, {
      label: title,
      summary,
      retryOf: retryOf?.taskId,
    })
  );
  await repository.attach(runId, task.id);
  context.response.body = { task };
  context.response.status = 201;
}

export const createProjectExport: RouteMiddleware<{ id: string }, ProjectExportCreateInput> = async context => {
  const services = await getProjectExportContext(context);
  const body = context.requestBody;
  if (!body || typeof body !== 'object') throw new RequestError('Missing export options');
  const { label, summary, preset } = body;
  if (
    typeof label !== 'string' ||
    !label.trim() ||
    label.length > 250 ||
    (summary !== undefined && (typeof summary !== 'string' || summary.length > 2000))
  ) {
    throw new RequestError('Invalid export name or summary');
  }

  if (preset !== undefined) {
    if (preset !== STANDARD_EXPORT_PRESET) throw new RequestError('Unknown export preset');
    const { includeContributions, manifestIds, collectionId } = body;
    if (
      (includeContributions !== undefined && typeof includeContributions !== 'boolean') ||
      (manifestIds !== undefined &&
        (!Array.isArray(manifestIds) ||
          !manifestIds.length ||
          manifestIds.length > 500 ||
          !manifestIds.every(validId))) ||
      (collectionId !== undefined && (!validId(collectionId) || manifestIds !== undefined))
    ) {
      throw new RequestError('Invalid standard export options');
    }

    const exportPlan = standardExportPlan(!!includeContributions);
    await scheduleProjectExport(
      context,
      services,
      {
        standard: { includeContributions, manifestIds: manifestIds && [...new Set(manifestIds)], collectionId },
        exportPlan,
        subjectExports: exportPlan.project,
      },
      label,
      summary
    );
    return;
  }

  const exportPlan = validatePlan(body.request?.exportPlan);
  for (const level of ['project', 'manifest', 'canvas'] as const) {
    for (const [type] of exportPlan[level]) {
      const format = services.siteApi.projectExport.getDefinition(type, services.auth.siteId);
      if (!format?.supportedTypes.includes(level)) throw new RequestError('Unknown export format');
    }
  }
  await scheduleProjectExport(context, services, { exportPlan, subjectExports: exportPlan.project }, label, summary);
};

export const retryProjectExport: RouteMiddleware<ProjectExportParams> = async context => {
  const services = await getProjectExportContext(context);
  const run = await services.repository.getForTask(services.auth.siteId, services.project.id, context.params.taskId);
  if (!run) throw new NotFound();
  if (run.staging_released_at) throw new RequestError('The recovery window for this export has expired');
  const task = await services.siteApi.getTask<exportResourceTask.ExportResourceTask>(context.params.taskId);
  if (task.status !== -1 && task.state?.exportRun?.phase !== 'partial')
    throw new RequestError('This export has no failed work to retry');
  await scheduleProjectExport(context, services, run.request, task.name, task.description, {
    id: run.id,
    taskId: context.params.taskId,
  });
};

export const removeProjectExport: RouteMiddleware<ProjectExportParams> = async context => {
  const { auth, project, siteApi } = await getProjectExportContext(context);
  const { taskId } = context.params;
  await context.connection.transaction(async db => {
    const run = await new ProjectExportRepository(db).getForTask(auth.siteId, project.id, taskId);
    if (run) {
      const locked = await db.oneFirst<boolean>(
        sql`select pg_try_advisory_xact_lock(${projectExportSiteLock}, ${auth.siteId})`
      );
      if (!locked) throw new RequestError('Another export is running. Try removing this export once it finishes.');
    }
    const task = await siteApi.getTask<exportResourceTask.ExportResourceTask>(taskId, { detail: true });
    if (
      task.id !== taskId ||
      task.type !== exportResourceTask.type ||
      task.subject !== `urn:madoc:project:${project.id}` ||
      task.parameters?.[0]?.runId !== run?.id
    )
      throw new NotFound();
    if (task.status !== -1 && task.status !== 3)
      throw new RequestError('Wait for the export to finish before removing it');

    if (run) {
      // A retry can still reference the staged work. Leave it to the staging-cleanup job.
      await fs.rm(exportArchive(run.id), { force: true });
      await fs.rm(exportErrorReport(run.id), { force: true });
    }
    // Legacy tasks share download paths, so only remove their task record.
    await siteApi.deleteTask(taskId);
  });
  context.status = 204;
};

function projectExportFile(errors = false): RouteMiddleware<ProjectExportParams & { slug: string }> {
  return async context => {
    const { repository, auth, project } = await getProjectExportContext(context);
    const run = await repository.getForTask(auth.siteId, project.id, context.params.taskId);
    if (!run?.finished_at || run.request.output.type !== 'zip') throw new NotFound();
    const filename = errors ? 'errors.jsonl' : run.request.output.fileName;
    const path = errors ? exportErrorReport(run.id) : exportArchive(run.id);
    const stats = await fs.stat(path).catch(error => {
      if (error.code === 'ENOENT') throw new NotFound();
      throw error;
    });
    if (!stats.isFile()) throw new NotFound();
    context.attachment(filename);
    context.type = errors ? 'application/x-ndjson' : 'application/zip';
    context.set('Cache-Control', 'private, no-store');
    context.body = createReadStream(path);
    context.length = stats.size;
  };
}

export const downloadProjectExport = projectExportFile();
export const downloadProjectExportErrors = projectExportFile(true);
