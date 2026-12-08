/** @jest-environment node */
import type { ApiClient } from '../../src/gateway/api';
import { reconcileStalledExport } from '../../src/queue/reconcile-stalled-export';

const reason = 'job stalled more than allowable limit';
const job = { type: 'export-resource-task', taskId: 'export-1', context: ['urn:madoc:site:4'] };
const task = {
  type: job.type,
  status: 2,
  parameters: [{ runId: 'run-1' }, { siteId: 4 }],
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

function setup(result: unknown = task) {
  const client = { getTask: jest.fn().mockResolvedValue(result), updateTask: jest.fn(), dispose: jest.fn() };
  const asUser = jest.fn().mockReturnValue(client);
  return { client, asUser, api: { asUser } as unknown as ApiClient };
}

test('a terminal BullMQ stall records the failure without discarding export progress', async () => {
  const { client, asUser, api } = setup();
  await reconcileStalledExport(job, reason, api);
  expect(asUser).toHaveBeenCalledWith({ siteId: 4 }, {}, true);
  expect(client.updateTask).toHaveBeenCalledWith(job.taskId, {
    status: -1,
    status_text: 'Failed',
    state: { ...task.state, didError: true, error: reason, exportRun: { ...task.state.exportRun, phase: 'failed' } },
  });
  expect(client.dispose).toHaveBeenCalled();
});

test.each([
  { ...task, status: 3 },
  { ...task, status: -1 },
  { ...task, parameters: [{ runId: 'run-1' }, { siteId: 8 }] },
  { ...task, parameters: [{}, { siteId: 4 }] },
])('leaves completed, failed, mismatched and legacy tasks alone', async storedTask => {
  const { client, api } = setup(storedTask);
  await reconcileStalledExport(job, reason, api);
  expect(client.updateTask).not.toHaveBeenCalled();
  expect(client.dispose).toHaveBeenCalled();
});

test('ignores an unrelated queue job', async () => {
  const { asUser, api } = setup();
  await reconcileStalledExport({ ...job, type: 'import-collection-task' }, reason, api);
  expect(asUser).not.toHaveBeenCalled();
});
