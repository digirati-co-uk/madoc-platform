/** @jest-environment node */
import type { ApiClient } from '../../src/gateway/api';
import { type ExportQueueJobData, reconcileStalledExport } from '../../src/queue/reconcile-stalled-export';

const reason = 'job stalled more than allowable limit';
const data = { type: 'export-resource-task', taskId: 'export-1', context: ['urn:madoc:site:4'] };
const task = {
  type: data.type,
  status: 2,
  parameters: [{ runId: 'run-1', subject: { type: 'project', id: 10 } }, { siteId: 4 }],
  state: {
    didError: false,
    exportRun: {
      phase: 'exporting',
      completed: 4227,
      total: 110219,
      failed: 2,
      artifactReady: false,
      retryOf: 'previous',
    },
  },
};

function setup({
  storedTask = task,
  recovery,
  completed = 4227,
}: {
  storedTask?: unknown;
  recovery?: ExportQueueJobData['exportRecovery'];
  completed?: number;
} = {}) {
  const client = { getTask: jest.fn().mockResolvedValue(storedTask), updateTask: jest.fn(), dispose: jest.fn() };
  const asUser = jest.fn().mockReturnValue(client);
  const api = { asUser } as unknown as ApiClient;
  const job = {
    data: { ...data, exportRecovery: recovery },
    getState: jest.fn().mockResolvedValue('failed'),
    update: jest.fn().mockResolvedValue(undefined),
    retry: jest.fn().mockResolvedValue(undefined),
  };
  const repository = {
    getForTask: jest.fn().mockResolvedValue({ id: 'run-1', staging_released_at: null }),
    stats: jest.fn().mockResolvedValue({ succeeded: completed - 2, empty: 0, failed: 2, expected: 110219 }),
  };
  const reconcile = () => reconcileStalledExport(job, reason, api, () => repository);
  return { client, asUser, job, repository, reconcile };
}

test('automatically requeues the same job and keeps its real progress in the existing task', async () => {
  const { client, asUser, job, reconcile } = setup({ completed: 4230 });
  await reconcile();
  expect(asUser).toHaveBeenCalledWith({ siteId: 4 }, {}, true);
  expect(job.update).toHaveBeenCalledWith({ ...data, exportRecovery: { completed: 4230, attempts: 1 } });
  expect(client.updateTask).toHaveBeenCalledWith(data.taskId, {
    status: 2,
    status_text: 'Resuming export',
    state: {
      ...task.state,
      didError: true,
      exportRun: { ...task.state.exportRun, phase: 'queued', completed: 4230 },
    },
  });
  expect(job.retry).toHaveBeenCalledWith('failed');
  expect(client.dispose).toHaveBeenCalled();
});

test('even one newly processed item resets the retry allowance when the task snapshot is stale', async () => {
  const { job, reconcile } = setup({ recovery: { completed: 4227, attempts: 2 }, completed: 4228 });
  await reconcile();
  expect(job.update).toHaveBeenCalledWith({ ...data, exportRecovery: { completed: 4228, attempts: 1 } });
  expect(job.retry).toHaveBeenCalledTimes(1);
});

test('one stall without progress consumes the remaining retry at that checkpoint', async () => {
  const { job, reconcile } = setup({ recovery: { completed: 4227, attempts: 1 } });
  await reconcile();
  expect(job.update).toHaveBeenCalledWith({ ...data, exportRecovery: { completed: 4227, attempts: 2 } });
  expect(job.retry).toHaveBeenCalledTimes(1);
});

test('exhausting the allowance marks the one task failed and keeps its progress', async () => {
  const { client, job, reconcile } = setup({ recovery: { completed: 4227, attempts: 2 } });
  await reconcile();
  expect(job.retry).not.toHaveBeenCalled();
  expect(client.updateTask).toHaveBeenCalledWith(data.taskId, {
    status: -1,
    status_text: 'Failed',
    state: {
      ...task.state,
      didError: true,
      error: reason,
      exportRun: { ...task.state.exportRun, phase: 'failed' },
    },
  });
  expect(client.dispose).toHaveBeenCalled();
});

test('expired staging does not trigger an automatic retry', async () => {
  const { client, job, repository, reconcile } = setup();
  repository.getForTask.mockResolvedValue({ id: 'run-1', staging_released_at: '2026-12-01' });
  await reconcile();
  expect(job.retry).not.toHaveBeenCalled();
  expect(client.updateTask).toHaveBeenCalledWith(data.taskId, expect.objectContaining({ status: -1 }));
});

test('a lost Redis reply after successful requeue does not mark the running export failed', async () => {
  const { client, job, reconcile } = setup();
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    job.retry.mockRejectedValue(new Error('Connection closed'));
    job.getState.mockResolvedValueOnce('failed').mockResolvedValueOnce('waiting');
    await reconcile();
    expect(client.updateTask).toHaveBeenCalledTimes(1);
    expect(client.updateTask).toHaveBeenCalledWith(data.taskId, expect.objectContaining({ status: 2 }));
  } finally {
    log.mockRestore();
  }
});

test.each([
  { ...task, status: 3 },
  { ...task, status: -1 },
  { ...task, parameters: [task.parameters[0], { siteId: 8 }] },
  { ...task, parameters: [{}, { siteId: 4 }] },
])('leaves completed, failed, mismatched and legacy tasks alone', async storedTask => {
  const { client, job, reconcile } = setup({ storedTask });
  await reconcile();
  expect(job.retry).not.toHaveBeenCalled();
  expect(client.updateTask).not.toHaveBeenCalled();
  expect(client.dispose).toHaveBeenCalled();
});

test('ignores an unrelated queue job', async () => {
  const { asUser, job, reconcile } = setup();
  job.data.type = 'import-collection-task';
  await reconcile();
  expect(asUser).not.toHaveBeenCalled();
});
