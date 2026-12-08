/** @jest-environment node */
import { api } from '../../src/gateway/api.server';
import { assignReview } from '../../src/routes/projects/assign-review';
import {
  serializeTabularCellFlags,
  TABULAR_CELL_FLAGS_PROPERTY,
} from '../../src/frontend/shared/utility/tabular-cell-flags';
import type { CrowdsourcingTask } from '../../src/gateway/tasks/crowdsourcing-task';
import type { BaseTask } from '../../src/gateway/tasks/base-task';
import type { ProjectConfiguration } from '../../src/types/schemas/project-configuration';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

const reviewer = { id: 21, name: 'Reviewer One', site_role: 'reviewer' };
const otherReviewer = { id: 22, name: 'Reviewer Two', site_role: 'reviewer' };
const automated = { id: 23, name: 'Bot', site_role: 'reviewer', automated: true };
const canvasReview = (id: string, canvas: number, manifest = 10): BaseTask => ({
  id,
  type: 'crowdsourcing-review',
  name: id,
  subject: `urn:madoc:canvas:${canvas}`,
  subject_parent: `urn:madoc:manifest:${manifest}`,
  root_task: 'project-task',
  status: 0,
});

function setup(overrides: Partial<ProjectConfiguration> = {}) {
  const task = canvasReview('new', 11);
  const tasks = [task, canvasReview('also-new', 12)];
  const config: Partial<ProjectConfiguration> = {
    claimGranularity: 'manifest',
    randomlyAssignReviewer: true,
    ...overrides,
  };
  const getProject = jest.fn(async () => ({ id: 4, task_id: 'project-task', config }));
  const getTask = jest.fn(async (id: string) => tasks.find(t => t.id === id));
  const assignUserToTask = jest.fn(async (id: string, assignee: NonNullable<BaseTask['assignee']>) => {
    const target = tasks.find(t => t.id === id);
    if (target) target.assignee = assignee;
  });
  const contributions: Array<Pick<CrowdsourcingTask, 'id' | 'status' | 'state'>> = [];
  const getCaptureModelRevision = jest.fn();
  const getTasks = jest.fn(
    async (_page: number, query: { subject?: string; subject_parent?: string; type: string }) => ({
      tasks:
        query.type === 'crowdsourcing-task'
          ? contributions
          : tasks.filter(
              t =>
                t.type === query.type &&
                (query.subject_parent ? t.subject_parent === query.subject_parent : t.subject === query.subject)
            ),
    })
  );
  const userApi = { getProject, getTask, getTasks, assignUserToTask, getCaptureModelRevision };
  jest.mocked(api.asUser).mockReturnValue(userApi as unknown as ReturnType<typeof api.asUser>);
  const siteManager = {
    getUsersByRoles: jest.fn(async () => [reviewer, otherReviewer, automated]),
    getSiteUserById: jest.fn(async () => reviewer),
    getSiteCreator: jest.fn(async () => reviewer),
  };
  const query = jest.fn();
  let previous = Promise.resolve<unknown>(undefined);
  const transaction = jest.fn((run: (connection: { query: typeof query }) => Promise<unknown>) => {
    const current = previous.then(() => run({ query }));
    previous = current.catch(() => undefined);
    return current;
  });

  return {
    task,
    tasks,
    contributions,
    getCaptureModelRevision,
    siteManager,
    assignUserToTask,
    getTask,
    getTasks,
    transaction,
    query,
    assign: async (task_id = 'new') => {
      const context = {
        params: { id: '4' },
        state: { jwt: { user: { id: 7 }, site: { id: 5 }, scope: ['site.admin'] } },
        requestBody: { task_id },
        disposableApis: [],
        response: { body: undefined as unknown },
        connection: { transaction },
        siteManager,
      };
      await assignReview(context as unknown as Parameters<typeof assignReview>[0], jest.fn());
      return context.response.body;
    },
  };
}

afterEach(() => jest.restoreAllMocks());

test('simultaneous canvas reviews converge on one reviewer by default', async () => {
  const fixture = setup({ reviewerPool: [21, 22] });
  jest.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValue(0.99);

  await Promise.all([fixture.assign(), fixture.assign('also-new')]);

  expect(fixture.transaction).toHaveBeenCalledTimes(2);
  const key = 'madoc:reviewer:5:4:urn:madoc:manifest:10';
  expect(fixture.query.mock.calls).toEqual([
    [expect.objectContaining({ sql: expect.stringContaining('pg_advisory_xact_lock'), values: [key] })],
    [expect.objectContaining({ sql: expect.stringContaining('pg_advisory_xact_lock'), values: [key] })],
  ]);
  expect(fixture.tasks.map(t => t.assignee?.id)).toEqual(['urn:madoc:user:21', 'urn:madoc:user:21']);
});

test('reuses an eligible completed sibling while ignoring other manifests and users outside the pool', async () => {
  const fixture = setup({ reviewerPool: [21, 22] });
  fixture.tasks.push(
    { ...canvasReview('different-manifest', 13, 14), status: 3, assignee: { id: 'urn:madoc:user:21' } },
    { ...canvasReview('outside-pool', 13), status: 3, assignee: { id: 'urn:madoc:user:23' } },
    { ...canvasReview('sibling', 14), status: 3, assignee: { id: 'urn:madoc:user:22' } }
  );
  jest.spyOn(Math, 'random').mockReturnValue(0);

  expect(await fixture.assign()).toMatchObject({ user: { id: 22 } });
  expect(fixture.task.assignee?.id).toBe('urn:madoc:user:22');
});

test.each([
  { claimGranularity: 'canvas' },
  { keepManifestReviewsTogether: false },
] satisfies Partial<ProjectConfiguration>[])('assigns independently with %j', async config => {
  const fixture = setup({ ...config, reviewerPool: [21, 22] });
  jest.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValue(0.99);

  await fixture.assign();
  await fixture.assign('also-new');

  expect(fixture.transaction).not.toHaveBeenCalled();
  expect(fixture.tasks.map(t => t.assignee?.id)).toEqual(['urn:madoc:user:21', 'urn:madoc:user:22']);
});

test('leaves the task open for manual assignment if the explicit pool has no active site members', async () => {
  const fixture = setup({ reviewerPool: [999] });

  expect(await fixture.assign()).toMatchObject({ user: null });
  expect(fixture.assignUserToTask).not.toHaveBeenCalled();
});

test('late automatic assignment leaves a closed review terminal', async () => {
  const fixture = setup({ claimGranularity: 'canvas', reviewerPool: [21] });
  fixture.task.parent_task = 'canvas-task';
  fixture.getTask
    .mockResolvedValueOnce(fixture.task)
    .mockResolvedValueOnce(undefined) // The parent task.
    .mockResolvedValueOnce({ ...fixture.task, status: -1 });

  expect(await fixture.assign()).toEqual({ user: null, reason: 'This review is closed.' });
  expect(fixture.query).toHaveBeenCalledWith(expect.objectContaining({ values: ['madoc:review-parent:canvas-task'] }));
  expect(fixture.assignUserToTask).not.toHaveBeenCalled();
});

test('keeps the legacy single custom reviewer when there is no named pool', async () => {
  const fixture = setup({ randomlyAssignReviewer: false, manuallyAssignedReviewer: 21 });

  expect(await fixture.assign()).toMatchObject({ user: reviewer });
  expect(fixture.task.assignee?.id).toBe('urn:madoc:user:21');
});

test('skips an automated reviewer for a flagged contribution before its review link is saved', async () => {
  const fixture = setup({ reviewerPool: [23, 22] });
  fixture.task.parameters = ['contribution', 'canvas'];
  fixture.task.parent_task = 'canvas-task';
  fixture.contributions.push({
    id: 'contribution',
    status: 2,
    state: { revisionId: 'flagged-revision' },
  });
  fixture.tasks.push({
    ...canvasReview('bot-sibling', 14),
    status: 3,
    assignee: { id: 'urn:madoc:user:23' },
  });
  const flags = serializeTabularCellFlags({
    '0:label': { rowIndex: 0, columnKey: 'label', flaggedAt: '2026-12-03T00:00:00Z' },
  });
  fixture.getCaptureModelRevision.mockResolvedValue({
    document: { properties: { [TABULAR_CELL_FLAGS_PROPERTY]: [{ value: flags }] } },
  });

  expect(await fixture.assign()).toMatchObject({ user: { id: 22 } });
  expect(fixture.getCaptureModelRevision).toHaveBeenCalledWith('flagged-revision');
});
