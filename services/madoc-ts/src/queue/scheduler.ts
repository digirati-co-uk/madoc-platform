import { Queue, QueueScheduler, QueueSchedulerOptions, QueueEvents } from 'bullmq';
import { api } from '../gateway/api.server';
import { createPostgresPool } from '../database/create-postgres-pool';
import { config } from '../config';
import { ProjectExportRepository } from '../repository/project-export-repository';
import { type ExportQueueJobData, reconcileStalledExport } from './reconcile-stalled-export';

const configOptions: QueueSchedulerOptions = {
  connection: {
    host: process.env.REDIS_HOST,
    db: 2,
  },
};

const scheduler = new QueueScheduler('madoc-ts', configOptions);
const queueEvents = new QueueEvents('madoc-ts', configOptions);
let jobLookup: Queue<ExportQueueJobData> | undefined;
let exportRepository: ProjectExportRepository | undefined;

if (process.env.NODE_ENV !== 'production') {
  queueEvents.on('completed', jobId => {
    console.log('done', jobId);
  });
  queueEvents.on('waiting', ({ jobId }) => {
    console.log(`A job with ID ${jobId} is waiting`);
  });
}

queueEvents.on('failed', (jobId, err) => {
  console.error('Job failed with error error', jobId, err);
});

scheduler.on('failed', (jobId, error) => {
  // The scheduler's connection can be blocked waiting for the next delayed job.
  jobLookup ??= new Queue('madoc-ts', configOptions);
  void jobLookup
    .getJob(jobId)
    .then(job =>
      reconcileStalledExport(job, error.message, api, () => {
        return (exportRepository ??= new ProjectExportRepository(createPostgresPool(config.postgres)));
      })
    )
    .catch(error => console.error('Could not reconcile stalled project export', jobId, error));
});

console.log(`Scheduler ${scheduler.name} starting...`);

scheduler
  .waitUntilReady()
  .then(() => {
    console.log(`Scheduler ${scheduler.name} started...`);
  })
  .catch(e => {
    console.log(e);
    console.log(`Scheduler ${scheduler.name} error`);
    throw e; // Will restart.
  });
