/** @jest-environment node */
import type { ApiClient } from '../../../src/gateway/api';
import { jobHandler } from '../../../src/gateway/tasks/crowdsourcing-manifest-task';

function structuralTask(type: 'manifest' | 'collection', id: number, status = 3) {
  return {
    id: `${type}-${id}`,
    type: `crowdsourcing-${type}-task`,
    subject: `urn:madoc:${type}:${id}`,
    status,
  };
}

test.each([true, false])('rolls up completed children by type (nested child complete: %s)', async nestedComplete => {
  const manifest = { ...structuralTask('manifest', 3), parent_task: 'collection-2' };
  const nested = {
    ...structuralTask('collection', 2, 1),
    parent_task: 'collection-1',
    subtasks: [manifest],
  };
  const outer = {
    ...structuralTask('collection', 1, 1),
    subtasks: [
      structuralTask('manifest', 2),
      nested,
      structuralTask('manifest', 4),
      structuralTask('collection', 4, nestedComplete ? 3 : 1),
    ],
  };
  const api = {
    getTask: jest.fn().mockResolvedValue(manifest),
    getProjects: jest.fn().mockResolvedValue({ pagination: { totalResults: 1 }, projects: [{ id: 5 }] }),
    getProject: jest.fn().mockResolvedValue({ config: { activityStreams: { manifest: false } } }),
    getTaskById: jest.fn().mockImplementation(async id => (id === nested.id ? nested : outer)),
    getCollectionStructure: jest.fn().mockImplementation(async id => ({
      items:
        id === 2
          ? [{ id: 3, type: 'manifest' }]
          : [
              { id: 2, type: 'manifest' },
              { id: 2, type: 'collection' },
              { id: 4, type: 'collection' },
            ],
    })),
    updateTask: jest.fn().mockImplementation(async id => {
      (id === nested.id ? nested : outer).status = 3;
    }),
  };
  const complete = () => jobHandler('status.3', manifest.id, api as unknown as ApiClient, {});

  await complete();
  await complete();

  expect(api.updateTask.mock.calls.map(([id]) => id)).toEqual(
    nestedComplete ? ['collection-2', 'collection-1'] : ['collection-2']
  );
});
