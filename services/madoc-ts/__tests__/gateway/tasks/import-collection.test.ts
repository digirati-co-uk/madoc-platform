import {
  getManifestImportChanges,
  getManifestImportResult,
} from '../../../src/gateway/tasks/collection-import-helpers';
import type { ApiClient } from '../../../src/gateway/api';
import { jobHandler } from '../../../src/gateway/tasks/import-collection';
import { fetchIiifResource } from '../../../src/gateway/tasks/fetch-iiif-resource';

jest.mock('../../../src/gateway/tasks/fetch-iiif-resource', () => ({ fetchIiifResource: jest.fn() }));
jest.mock('del', () => ({ deleteAsync: jest.fn() }));

interface ManifestSubtask {
  id: string;
  type: string;
  name: string;
  subject: string;
  status: number;
  state: { resourceId?: number };
}

function manifestSubtask(subject: string, status: number, resourceId?: number): ManifestSubtask {
  return {
    id: `${subject}-${status}`,
    type: 'madoc-manifest-import',
    name: subject,
    subject,
    status,
    state: resourceId === undefined ? {} : { resourceId },
  };
}

test('queues every missing manifest together', () => {
  const manifestIds = ['https://example.org/1', 'https://example.org/2', 'https://example.org/3'];

  const changes = getManifestImportChanges([], manifestIds);

  expect(changes.manifestIdsToCreate).toEqual(manifestIds);
  expect(changes.taskIdsToRetry).toEqual([]);
});

test('retries failed manifests without duplicating active or completed tasks', () => {
  const subtasks = [
    manifestSubtask('https://example.org/1', 3, 101),
    manifestSubtask('https://example.org/2', 2),
    manifestSubtask('https://example.org/3', -1),
  ];

  const changes = getManifestImportChanges(subtasks, [
    'https://example.org/1',
    'https://example.org/2',
    'https://example.org/3',
    'https://example.org/4',
  ]);

  expect(changes.manifestIdsToCreate).toEqual(['https://example.org/4']);
  expect(changes.taskIdsToRetry).toEqual(['https://example.org/3--1']);
});

test('finalizes only usable imports unless terminal errors are explicitly skipped', () => {
  const manifestIds = [
    'https://example.org/1',
    'https://example.org/2',
    'https://example.org/3',
    'https://example.org/4',
  ];
  const subtasks = [
    manifestSubtask(manifestIds[0], 3, 101),
    manifestSubtask(manifestIds[1], -1),
    manifestSubtask(manifestIds[2], 3, 103),
    manifestSubtask(manifestIds[3], 3),
  ];

  expect(getManifestImportResult(subtasks, manifestIds)).toBeUndefined();
  expect(getManifestImportResult(subtasks, manifestIds, true)).toEqual({
    resourceIds: [101, 103],
    skippedManifestIds: [manifestIds[1], manifestIds[3]],
  });
});

test.each([true, false])('completes a settled partial import with auto-publish %s', async autoPublishImport => {
  const manifestIds = ['https://example.org/first', 'https://example.org/forbidden', 'https://example.org/last'];
  const first = manifestSubtask(manifestIds[0], 3, 101);
  const client = {
    acceptTask: jest.fn().mockResolvedValue({
      parameters: [4, 5],
      parent_task: 'parent',
      state: { resourceId: 40, manifestIds, skipFailedManifests: true },
      subtasks: [first],
    }),
    getTasks: jest.fn().mockResolvedValue({
      tasks: [first, manifestSubtask(manifestIds[1], -1), manifestSubtask(manifestIds[2], 3, 103)],
    }),
    updateTask: jest.fn().mockResolvedValue(undefined),
  };
  const userApi = {
    updateCollectionStructure: jest.fn(),
    getSiteDetails: jest.fn().mockResolvedValue({ config: { autoPublishImport } }),
    publishCollection: jest.fn(),
  };
  await jobHandler('created', 'collection-task', {
    ...client,
    asUser: () => userApi,
  } as unknown as ApiClient);

  expect(fetchIiifResource).not.toHaveBeenCalled();
  expect(client.getTasks).toHaveBeenCalledWith(0, {
    parent_task_id: 'collection-task',
    type: 'madoc-manifest-import',
    all: true,
    detail: true,
  });
  expect(userApi.updateCollectionStructure).toHaveBeenCalledWith(40, [101, 103]);
  expect(userApi.publishCollection.mock.calls).toEqual(autoPublishImport ? [[40]] : []);
  expect(client.updateTask).toHaveBeenCalledWith(
    'collection-task',
    expect.objectContaining({
      status: 3,
      status_text: 'done with skipped manifests',
      state: expect.objectContaining({
        skippedManifestIds: [manifestIds[1]],
      }),
    })
  );
});
