import type { Job } from 'bullmq';
import type { ApiClient } from '../gateway/api';
import { type ExportResourceTask, type as exportTaskType } from '../gateway/tasks/export-resource-task';
import type { ProjectExportRepository } from '../repository/project-export-repository';

export type ExportQueueJobData = {
  type?: string;
  taskId?: string;
  context?: string[];
  exportRecovery?: { completed: number; attempts: number };
};

type StalledJob = Pick<Job<ExportQueueJobData>, 'data' | 'getState' | 'update' | 'retry'>;
const retriesAtSameCheckpoint = 2;

// BullMQ's scheduler finalises exhausted stalls without running the worker's failure listener.
export async function reconcileStalledExport(
  job: StalledJob | undefined,
  reason: string,
  api: ApiClient,
  getRepository: () => Pick<ProjectExportRepository, 'getForTask' | 'stats'>
) {
  const data = job?.data;
  if (!job || data?.type !== exportTaskType || !data.taskId || !Array.isArray(data.context)) return;
  const siteUrn = data.context.find(value => /^urn:madoc:site:[1-9]\d*$/.test(value));
  if (!siteUrn || (await job.getState()) !== 'failed') return;
  const siteId = Number(siteUrn.split(':').at(-1));
  const taskApi = api.asUser({ siteId }, {}, true);
  try {
    const task = await taskApi.getTask<ExportResourceTask>(data.taskId);
    const [request, owner] = task.parameters;
    const state = task.state;
    if (
      task.type !== exportTaskType ||
      owner?.siteId !== siteId ||
      !request?.runId ||
      request.subject?.type !== 'project' ||
      !state?.exportRun ||
      state.exportRun.artifactReady ||
      task.status === 3 ||
      task.status === -1
    )
      return;

    let progress = state.exportRun;
    try {
      const repository = getRepository();
      const run = await repository.getForTask(siteId, request.subject.id, data.taskId);
      if (run?.id === request.runId && !run.staging_released_at) {
        const stats = await repository.stats(run.id);
        const completed = stats.succeeded + stats.empty + stats.failed;
        progress = { ...progress, completed, total: stats.expected, failed: stats.failed };
        const last = data.exportRecovery;
        const attempts = last && completed <= last.completed ? last.attempts : 0;
        if (attempts < retriesAtSameCheckpoint) {
          await job.update({
            ...data,
            exportRecovery: { completed: Math.max(completed, last?.completed ?? 0), attempts: attempts + 1 },
          });
          await taskApi.updateTask(data.taskId, {
            status: 2,
            status_text: 'Resuming export',
            state: { ...state, didError: stats.failed > 0, exportRun: { ...progress, phase: 'queued' } },
          });
          await job.retry('failed');
          return;
        }
      }
    } catch (error) {
      console.error('Could not requeue interrupted project export', data.taskId, error);
      // The retry command might have reached Redis even if its response was lost.
      if ((await job.getState()) !== 'failed') return;
    }

    await taskApi.updateTask(data.taskId, {
      status: -1,
      status_text: 'Failed',
      state: {
        ...state,
        didError: true,
        error: reason,
        exportRun: { ...progress, phase: 'failed', artifactReady: false },
      },
    });
  } finally {
    taskApi.dispose();
  }
}
