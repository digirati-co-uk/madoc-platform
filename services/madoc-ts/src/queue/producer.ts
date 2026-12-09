import * as annotationPage from '../gateway/tasks/import-annotation-page';
import * as iiifBackfill from '../gateway/tasks/backfill-iiif-properties';
import * as allIIIFBackfill from '../gateway/tasks/backfill-all-iiif-properties';
import { Job, Worker, WorkerOptions } from 'bullmq';
import { ApiClient } from '../gateway/api';
import * as manifest from '../gateway/tasks/import-manifest';
import * as collection from '../gateway/tasks/import-collection';
import * as canvas from '../gateway/tasks/import-canvas';
import * as crowdsourcing from '../gateway/tasks/crowdsourcing-task';
import * as review from '../gateway/tasks/crowdsourcing-review';
import { api } from '../gateway/api.server';
import * as crowdsourcingCanvas from '../gateway/tasks/crowdsourcing-canvas-task';
import * as crowdsourcingManifest from '../gateway/tasks/crowdsourcing-manifest-task';
import * as processManifestOcr from '../gateway/tasks/process-manifest-ocr';
import * as processCanvasOcr from '../gateway/tasks/process-canvas-ocr';
import * as searchIndex from '../gateway/tasks/search-index-task';
import * as fullReindex from '../gateway/tasks/full-reindex-task';
import * as apiActionTask from '../gateway/tasks/api-action-task';
import * as migrationTasks from '../capture-model-server/migration/migrate-model-task';
import * as exportResource from '../gateway/tasks/export-resource-task';
import { config } from '../config';
import { createPostgresPool } from '../database/create-postgres-pool';
import { lockReviewParent } from '../utility/lock-review-parent';

const configOptions: WorkerOptions = {
  connection: {
    host: process.env.REDIS_HOST,
    db: 2,
  },
  concurrency: 20,
};

let reviewLockPool: ReturnType<typeof createPostgresPool> | undefined;

function isContributionReviewEvent(name: string, type: string) {
  return type === crowdsourcing.type && (name === 'status.-1' || name === 'status.2' || name === 'status.3');
}

function getSiteId(context: string[]) {
  if (!context || !Array.isArray(context)) {
    return undefined;
  }
  const regex = /urn:madoc:(.*):(.*)/g;
  for (const ctx of context) {
    const result = regex.exec(ctx);
    if (!result) {
      continue;
    }

    const [, type, id] = result;

    if (type === 'site') {
      return Number(id);
    }
  }
}

const worker = new Worker(
  'madoc-ts',
  async job => {
    let contextualApi: ApiClient = api;
    let isContextual = false;

    if (job.data && job.data.context) {
      const siteId = getSiteId(job.data.context);
      if (siteId) {
        isContextual = true;
        contextualApi = api.asUser({ siteId }, {}, true);
      }
    }

    // Waiting for response from ping.
    // The worker runs multiple tasks at once. It may be possible to share this waiting across multiple tasks
    // to avoid the calls to /api/madoc. But since it's only hitting nginx, it shouldn't be a problem.
    let isWaiting = true;
    while (isWaiting) {
      try {
        await api.request('/api/madoc');
        isWaiting = false;
      } catch (e) {
        console.log('Waiting for Madoc to come online...');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    console.log('starting job...', job.id, job.data ? job.data.taskId : undefined);

    // @todo with the addition of automation - this will need to be changed so we can fetch the Task before handing
    //   it to the job handler. Every single handler already fetches the task, so this shouldn't be a problem
    //   The handlers can be changed quickly. We can also change this slightly messy code to work better.
    //   The remaining questions will be:
    //       - Should we only fetch the user if there is a supported automation?
    //       - Should we fetch the assignee details and pass to every job handler?

    try {
      switch (job.data.type) {
        case annotationPage.type:
          return await annotationPage.jobHandler(job.name, job.data.taskId, contextualApi);
        case iiifBackfill.type:
          return await iiifBackfill.jobHandler(job.name, job.data.taskId, contextualApi);
        case allIIIFBackfill.type:
          return await allIIIFBackfill.jobHandler(job.name, job.data.taskId, contextualApi);
        case collection.type:
          return await collection.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case manifest.type:
          return await manifest.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case canvas.type:
          return await canvas.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case crowdsourcing.type: {
          const run = () => crowdsourcing.jobHandler(job.name, job.data.taskId, contextualApi);
          if (!isContributionReviewEvent(job.name, job.data.type)) return await run();
          const task = await contextualApi.getTask(job.data.taskId);
          const parentId = task.parent_task;
          if (!parentId) return await run();
          // Submission can attach another contribution to a review while a decision is closing it.
          reviewLockPool ||= createPostgresPool(config.postgres);
          return await reviewLockPool.transaction(async connection => {
            await lockReviewParent(connection, parentId);
            return run();
          });
        }
        case review.type:
          return await review.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case crowdsourcingCanvas.type:
          return await crowdsourcingCanvas.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case crowdsourcingManifest.type:
          return await crowdsourcingManifest
            .jobHandler(job.name, job.data.taskId, contextualApi, job.data)
            .catch(err => {
              throw err;
            });
        case processManifestOcr.type:
          return await processManifestOcr.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case processCanvasOcr.type:
          return await processCanvasOcr.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case searchIndex.type:
          return await searchIndex.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case fullReindex.type:
          return await fullReindex.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case apiActionTask.type:
          return await apiActionTask.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case migrationTasks.type:
          return await migrationTasks.jobHandler(job.name, job.data.taskId, contextualApi).catch(err => {
            throw err;
          });
        case exportResource.type:
          return await exportResource
            .jobHandler(job.name, job.data.taskId, contextualApi, !!job.data.exportRecovery)
            .catch(err => {
              throw err;
            });

        default:
          // No our task.
          return true;
      }
    } catch (e: any) {
      console.log('failed', job.data.type, e && e.status, e && e.message);
      console.log(e);
      if (e && e.status && e.status === 404) {
        return true;
      }

      if (job.data.taskId) {
        try {
          // Leave this for now, the retry should be working.
          // await contextualApi.updateTask(job.data.taskId, { status: 0, status_text: 'Failed, retrying...' });
        } catch (err) {
          // no-op
        }
      }
      throw e;
    } finally {
      if (isContextual && contextualApi) {
        contextualApi.dispose();
      }
    }
  },
  configOptions
);

worker.on('failed', async (job: Job) => {
  // job has failed
  if (job.data && job.data.taskId) {
    let contextualApi;

    if (job.data.context) {
      const siteId = getSiteId(job.data.context);
      if (siteId) {
        contextualApi = api.asUser({ siteId }, {}, true);
      }
    }

    try {
      const taskApi = contextualApi || api;
      if (isContributionReviewEvent(job.name, job.data.type)) {
        // The user or reviewer has already made the transition. Retrying its side effects
        // must preserve the decision and avoid emitting another rejection event.
        if (job.attemptsMade >= (job.opts.attempts || 1)) {
          await taskApi.updateTask(job.data.taskId, { state: { error: job.failedReason } });
        }
        return;
      }
      const state =
        (job.data.type === allIIIFBackfill.type
          ? (await taskApi.getTask<allIIIFBackfill.IIIFBackfillTask>(job.data.taskId)).state
          : job.data.type === exportResource.type
            ? (await taskApi.getTask<exportResource.ExportResourceTask>(job.data.taskId)).state
            : {}) || {};
      if ('exportRun' in state && state.exportRun) {
        if (state.exportRun.artifactReady) return;
        state.exportRun = { ...state.exportRun, phase: 'failed', artifactReady: false };
      }
      await taskApi.updateTask(job.data.taskId, {
        status: -1,
        status_text: 'Failed',
        state: { ...state, error: job.failedReason || 'Task failed without an error message' },
      });
    } finally {
      if (contextualApi) {
        contextualApi.dispose();
      }
    }
  }
});

console.log(`Worker ${worker.name} started...`);
