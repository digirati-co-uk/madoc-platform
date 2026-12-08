import type { ApiClient } from '../gateway/api';
import { type ExportResourceTask, type as exportTaskType } from '../gateway/tasks/export-resource-task';

type QueueJobData = { type?: string; taskId?: string; context?: string[] };

// BullMQ's scheduler finalises exhausted stalls without running the worker's failure listener.
export async function reconcileStalledExport(job: QueueJobData | undefined, reason: string, api: ApiClient) {
  if (job?.type !== exportTaskType || !job.taskId || !Array.isArray(job.context)) return;
  const siteUrn = job.context.find(value => /^urn:madoc:site:[1-9]\d*$/.test(value));
  if (!siteUrn) return;
  const siteId = Number(siteUrn.split(':').at(-1));
  const taskApi = api.asUser({ siteId }, {}, true);
  try {
    const task = await taskApi.getTask<ExportResourceTask>(job.taskId);
    const [request, owner] = task.parameters;
    const state = task.state;
    if (
      task.type !== exportTaskType ||
      owner?.siteId !== siteId ||
      !request?.runId ||
      !state?.exportRun ||
      state.exportRun.artifactReady ||
      task.status === 3 ||
      task.status === -1
    )
      return;

    await taskApi.updateTask(job.taskId, {
      status: -1,
      status_text: 'Failed',
      state: {
        ...state,
        didError: true,
        error: reason,
        exportRun: { ...state.exportRun, phase: 'failed', artifactReady: false },
      },
    });
  } finally {
    taskApi.dispose();
  }
}
