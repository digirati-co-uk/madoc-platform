/** @jest-environment node */
import { promises as fs } from 'fs';
import { exportArchive, exportErrorReport } from '../../src/extensions/project-export/export-artifact';
import { api } from '../../src/gateway/api.server';
import { removeProjectExport } from '../../src/routes/projects/create-project-export';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

const runId = '75068989-c440-4c59-a2ac-7b24590e7984';

function setup({
  status = 3,
  locked = true,
  found = true,
  legacy = false,
  subject = 'urn:madoc:project:10',
  type = 'export-resource-task',
  scope = ['site.admin'],
} = {}) {
  const scoped = {
    getTask: jest.fn().mockResolvedValue({
      id: 'export-task',
      status,
      type,
      subject,
      parameters: [{ runId: legacy ? undefined : runId }],
    }),
    deleteTask: jest.fn().mockResolvedValue(undefined),
  };
  jest.mocked(api.asUser).mockReturnValue(scoped as never);
  const db = {
    maybeOne: jest.fn().mockResolvedValue(found && !legacy ? { id: runId } : null),
    oneFirst: jest.fn().mockResolvedValue(locked),
  };
  const context = {
    params: { id: '10', taskId: 'export-task' },
    state: { jwt: { site: { id: 4 }, user: { id: 1 }, scope } },
    connection: {
      maybeOne: jest.fn().mockResolvedValue({ id: 10 }),
      transaction: (execute: (db: unknown) => Promise<void>) => execute(db),
    },
    disposableApis: [],
    status: 0,
  };
  const remove = () => removeProjectExport(context as unknown as Parameters<typeof removeProjectExport>[0], jest.fn());
  return { remove, context, db, scoped };
}

beforeEach(() => jest.spyOn(fs, 'rm').mockResolvedValue(undefined));
afterEach(() => jest.restoreAllMocks());

test.each([3, -1])('removes a terminal export (%d) and keeps its staged files', async status => {
  const { context, db, remove, scoped } = setup({ status });
  await remove();
  expect(db.maybeOne).toHaveBeenCalledWith(expect.objectContaining({ values: [4, 10, 'export-task'] }));
  expect(fs.rm).toHaveBeenNthCalledWith(1, exportArchive(runId), { force: true });
  expect(fs.rm).toHaveBeenNthCalledWith(2, exportErrorReport(runId), { force: true });
  expect(fs.rm).toHaveBeenCalledTimes(2);
  expect(scoped.deleteTask).toHaveBeenCalledWith('export-task');
  expect(context.status).toBe(204);
});

test.each([
  { status: 0 },
  { status: 2 },
  { locked: false },
  { found: false },
  { legacy: true, subject: 'urn:madoc:project:11' },
  { legacy: true, type: 'project-task' },
  { scope: ['models.contribute'] },
])('refuses active, locked, out-of-project and unauthorised removals', async options => {
  const { remove, scoped } = setup(options);
  await expect(remove()).rejects.toThrow();
  expect(fs.rm).not.toHaveBeenCalled();
  expect(scoped.deleteTask).not.toHaveBeenCalled();
});

test('removes a legacy export from the list and preserves the shared download path', async () => {
  const { context, remove, scoped } = setup({ legacy: true });
  await remove();
  expect(scoped.deleteTask).toHaveBeenCalledWith('export-task');
  expect(fs.rm).not.toHaveBeenCalled();
  expect(context.status).toBe(204);
});

test('keeps the task available for another removal attempt if storage fails', async () => {
  const { remove, scoped } = setup();
  jest.mocked(fs.rm).mockRejectedValueOnce(new Error('Storage unavailable'));
  await expect(remove()).rejects.toThrow('Storage unavailable');
  expect(scoped.deleteTask).not.toHaveBeenCalled();
});
