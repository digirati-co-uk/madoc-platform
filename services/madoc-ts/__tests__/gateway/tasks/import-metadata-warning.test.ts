/** @jest-environment node */
import type { ApiClient } from '../../../src/gateway/api';
import * as manifest from '../../../src/gateway/tasks/import-manifest';
import * as canvas from '../../../src/gateway/tasks/import-canvas';
import { fetchIiifResource } from '../../../src/gateway/tasks/fetch-iiif-resource';
import { saveManifestToDisk, tryGetManifest } from '../../../src/gateway/tasks/task-helpers';

jest.mock('del', () => ({ deleteAsync: jest.fn() }));
jest.mock('../../../src/gateway/tasks/fetch-iiif-resource', () => ({ fetchIiifResource: jest.fn() }));
jest.mock('../../../src/gateway/tasks/task-helpers', () => ({
  STATUS: { DONE: 3 },
  changeStatus: (statuses: string[], status: string, data: unknown) => ({
    status: statuses.indexOf(status),
    status_text: status,
    ...(data as Record<string, unknown>),
  }),
  manifestHash: (id: string) => id,
  saveManifestToDisk: jest.fn(),
  tryGetManifest: jest.fn(),
  getThumbnail: jest.fn(),
}));

const manifestUri = 'https://example.test/manifest';
const canvasUri = 'https://example.test/canvas';
const longText = '😀'.repeat(1000);
const sourceCanvas = { id: canvasUri, type: 'Canvas', height: 800, width: 600, items: [] };
const sourceManifest = {
  '@context': 'http://iiif.io/api/presentation/3/context.json',
  id: manifestUri,
  type: 'Manifest',
  label: { none: ['Book'] },
  summary: { en: ['Description', longText] },
  metadata: [{ label: { en: ['Note'] }, value: { en: [longText] } }],
  items: [sourceCanvas],
};

beforeEach(() => jest.resetAllMocks());

test('prepares the manifest warning before canvas imports run', async () => {
  jest.mocked(fetchIiifResource).mockResolvedValue(JSON.stringify(sourceManifest));
  jest.mocked(saveManifestToDisk).mockResolvedValue('/temporary/manifest.json');
  const task = { ...manifest.createTask(manifestUri, 5, 7), id: 'manifest-task' };
  const createManifest = jest.fn(async (_manifest: typeof sourceManifest) => ({ id: 123 }));
  const api = {
    acceptTask: jest.fn(async () => task),
    asUser: jest.fn(() => ({ createManifest })),
    updateTask: jest.fn(),
    addSubtasks: jest.fn(),
  };

  await manifest.jobHandler('created', task.id, api as unknown as ApiClient);

  const [[saved]] = createManifest.mock.calls;
  expect(saved.summary.en[0]).toBe('Description');
  expect(Buffer.byteLength(saved.summary.en[1])).toBeLessThan(2500);
  expect(Buffer.byteLength(saved.metadata[0].value.en[0])).toBeLessThan(2500);
  expect(api.updateTask).toHaveBeenCalledWith(
    task.id,
    expect.objectContaining({ status: 2, state: expect.objectContaining({ metadataTruncated: true }) })
  );
  expect(api.updateTask.mock.invocationCallOrder[0]).toBeLessThan(api.addSubtasks.mock.invocationCallOrder[0]);
});

test('imports a canvas with overlong raw metadata and records the warning on a successful task', async () => {
  const rawCanvas = { ...sourceCanvas, label: { en: [longText] } };
  jest.mocked(tryGetManifest).mockResolvedValue({
    manifest: { items: [sourceCanvas] },
    canvas: sourceCanvas,
    vault: { toPresentation3: () => sourceCanvas },
    unmodifiedManifest: { ...sourceManifest, items: [rawCanvas] },
  } as unknown as Awaited<ReturnType<typeof tryGetManifest>>);
  const task = { ...canvas.createTask(canvasUri, 5, '/temporary/manifest.json', manifestUri, 7), id: 'canvas-task' };
  const createCanvas = jest.fn(async (_canvas: typeof rawCanvas) => ({ id: 124 }));
  const api = {
    acceptTask: jest.fn(async () => task),
    asUser: jest.fn(() => ({ createCanvas })),
    updateTask: jest.fn(),
  };

  await canvas.jobHandler('created', task.id, api as unknown as ApiClient);

  const [[saved]] = createCanvas.mock.calls;
  expect(Buffer.byteLength(saved.label.en[0])).toBeLessThan(2500);
  expect(api.updateTask).toHaveBeenCalledWith(
    task.id,
    expect.objectContaining({ status: 3, state: expect.objectContaining({ resourceId: 124, metadataTruncated: true }) })
  );
});

test('finishes the manifest with a child warning once all canvases are saved', async () => {
  const task = {
    ...manifest.createTask(manifestUri, 5),
    id: 'manifest-task',
    status: 2,
    state: { resourceId: 123 },
    subtasks: [
      {
        ...canvas.createTask(canvasUri, 5, '/temporary/manifest.json', manifestUri),
        id: 'canvas-task',
        state: { resourceId: 124, canvasOrder: 0, metadataTruncated: true },
      },
    ],
  };
  const scopedApi = {
    getTask: jest.fn(async () => task),
    getSiteConfiguration: jest.fn(async () => ({})),
    updateManifestStructure: jest.fn(),
    newTask: jest.fn(),
    notifications: { createNotification: jest.fn() },
  };
  const api = {
    getTaskById: jest.fn(async () => task),
    asUser: jest.fn(() => scopedApi),
    updateTask: jest.fn(),
  };

  const event = 'subtask_type_status.madoc-canvas-import.3';
  await manifest.jobHandler(event, task.id, api as unknown as ApiClient);
  expect(api.updateTask).not.toHaveBeenCalled();

  task.subtasks[0].status = 3;
  await manifest.jobHandler(event, task.id, api as unknown as ApiClient);

  expect(scopedApi.updateManifestStructure).toHaveBeenCalledWith(123, [124]);
  expect(api.updateTask).toHaveBeenCalledWith(
    task.id,
    expect.objectContaining({ status: 3, state: expect.objectContaining({ metadataTruncated: true }) })
  );
});
