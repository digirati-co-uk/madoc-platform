/** @jest-environment node */
import { defaultSiteConfiguration } from '../../config.json';
import { api } from '../../src/gateway/api.server';
import { ApiClient } from '../../src/gateway/api';
import { BaseTask } from '../../src/gateway/tasks/base-task';
import { CrowdsourcingCanvasTask } from '../../src/gateway/tasks/crowdsourcing-canvas-task';
import { jobHandler } from '../../src/gateway/tasks/crowdsourcing-task';
import { deleteResourceClaim } from '../../src/routes/projects/delete-resource-claim';
import { ProjectConfiguration } from '../../src/types/schemas/project-configuration';
import { canUserClaimResource } from '../../src/utility/claim-utilities';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

const draft = {
  id: 'draft-claim',
  name: 'Canvas contribution',
  root_task: 'project-task',
  type: 'crowdsourcing-task',
  subject: 'urn:madoc:canvas:6',
  subject_parent: 'urn:madoc:manifest:5',
  status: 1,
  status_text: 'In progress',
  assignee: { id: 'urn:madoc:user:2' },
  state: { revisionId: 'draft-revision' },
};

const abandoned = { status: -1, status_text: 'abandoned' };
const requestBody = { taskId: draft.id, canvasId: 6, manifestId: 5 };

function setup({
  body = requestBody,
  scope = ['models.contribute'],
  userId = 2,
  claim = draft,
  config = {},
}: {
  body?: Partial<typeof requestBody> & { userId?: number };
  scope?: string[];
  userId?: number;
  claim?: typeof draft;
  config?: Partial<ProjectConfiguration>;
} = {}) {
  const task = { ...claim };
  const userApi = {
    getProject: jest.fn().mockResolvedValue({ id: 4, task_id: 'project-task' }),
    getProjectConfiguration: jest.fn().mockResolvedValue(config),
    getManifestCollections: jest.fn().mockResolvedValue({ collections: [] }),
  };
  const siteApi = {
    getTask: jest.fn().mockResolvedValue(task),
    getTasks: jest.fn().mockResolvedValue({ tasks: [task] }),
    updateTask: jest.fn().mockImplementation((id: string, changes: Partial<BaseTask>) => {
      Object.assign(task, changes);
      return Promise.resolve(task);
    }),
  };
  jest.mocked(api.asUser).mockImplementation(options => (options.userId ? userApi : siteApi) as never);
  const context = {
    externalConfig: { defaultSiteConfiguration },
    params: { id: '4' },
    requestBody: { ...body },
    state: { jwt: { site: { id: 1 }, user: { id: userId }, scope } },
    connection: { query: jest.fn().mockResolvedValue({ rowCount: 1 }) },
    response: {},
  };
  return {
    release: () => deleteResourceClaim(context as unknown as Parameters<typeof deleteResourceClaim>[0], jest.fn()),
    context,
    siteApi,
    task,
  };
}

test('releasing a draft frees the place for another volunteer and keeps the revision linked to its task', async () => {
  const { release, context, task, siteApi } = setup();
  const canvas: CrowdsourcingCanvasTask = {
    name: 'Canvas',
    subject: draft.subject,
    type: 'crowdsourcing-canvas-task',
    parameters: [],
    status: 1,
    state: { approvalsRequired: 1, maxContributors: 1 },
    subtasks: [task],
  };
  const canClaim = (userId: number) =>
    canUserClaimResource({
      task: canvas,
      config: {
        maxContributionsPerResource: 1,
        modelPageOptions: {
          preventContributionAfterRejection: true,
          preventMultipleUserSubmissionsPerResource: true,
        },
      },
      userId,
    });

  expect(canClaim(3)).toBe(false);
  await release();
  await release();

  expect(context.response).toMatchObject({ status: 204 });
  expect(siteApi.getTask).toHaveBeenCalledWith(draft.id);
  expect(siteApi.updateTask).toHaveBeenCalledTimes(1);
  expect(task).toMatchObject({ ...abandoned, state: draft.state });
  expect(canClaim(3)).toBe(true);
  expect(canClaim(2)).toBe(true);

  canvas.subtasks?.push({ ...draft, id: 'new-claim', assignee: { id: 'urn:madoc:user:3' } });
  expect(canClaim(2)).toBe(false);
});

test('an admin can unassign a draft assigned to another user', async () => {
  const { release, siteApi } = setup({
    body: { ...requestBody, userId: 2 },
    scope: ['site.admin'],
    userId: 3,
    claim: { ...draft, status: 0 },
    config: { preventCanvasClaimRelease: true },
  });
  await release();
  expect(siteApi.updateTask).toHaveBeenCalledWith(draft.id, abandoned);
});

test('a reviewer with assignment permission cannot release another user’s claim', async () => {
  const { release, siteApi } = setup({
    body: { ...requestBody, userId: 2 },
    scope: ['models.contribute', 'tasks.create'],
    userId: 3,
  });
  await expect(release()).rejects.toMatchObject({ status: 404 });
  expect(siteApi.getTask).not.toHaveBeenCalled();
  expect(siteApi.updateTask).not.toHaveBeenCalled();
});

test.each([
  { subject: 'urn:madoc:canvas:7' },
  { subject_parent: 'urn:madoc:manifest:7' },
  { root_task: 'other-project' },
  { assignee: { id: 'urn:madoc:user:3' } },
])('cannot release a task that does not match the canvas claim (%j)', async overrides => {
  const { release, siteApi } = setup({ claim: { ...draft, ...overrides } });
  await expect(release()).rejects.toMatchObject({ status: 404 });
  expect(siteApi.updateTask).not.toHaveBeenCalled();
});

test.each([2, 3, 4, -1])('does not release a non-draft task at status %d', async status => {
  const { release, siteApi } = setup({ claim: { ...draft, status } });
  await expect(release()).rejects.toThrow('Only unsubmitted canvas claims can be released');
  expect(siteApi.updateTask).not.toHaveBeenCalled();
});

test.each([
  { claimGranularity: 'manifest' },
  { contributionMode: 'transcription' },
  { preventCanvasClaimRelease: true },
] as const)('keeps canvas release unavailable for project configuration %j', async config => {
  const { release, siteApi } = setup({ config });
  await expect(release()).rejects.toThrow('Individual canvas claims cannot be released in this project');
  expect(siteApi.updateTask).not.toHaveBeenCalled();
});

test('still accepts the original canvas revoke request without the task ID', async () => {
  const { release, siteApi } = setup({ body: { canvasId: 6, manifestId: 5 } });
  await release();
  expect(siteApi.getTasks).toHaveBeenCalledWith(0, expect.objectContaining({ status: [0, 1] }));
  expect(siteApi.updateTask).toHaveBeenCalledWith(draft.id, abandoned);
});

test('an abandoned draft does not send the rejected submission notification', async () => {
  const createNotification = jest.fn();
  const taskApi = {
    getTask: jest
      .fn()
      .mockResolvedValueOnce({ ...draft, ...abandoned })
      .mockResolvedValueOnce({ ...draft, status: -1, status_text: 'rejected' }),
    crowdsourcing: { getCaptureModelRevision: jest.fn().mockResolvedValue(null) },
    notifications: { createNotification },
  } as unknown as ApiClient;

  await jobHandler('status.-1', draft.id, taskApi);
  expect(createNotification).not.toHaveBeenCalled();

  await jobHandler('status.-1', draft.id, taskApi);
  expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ title: 'Your submission was rejected.' }));
});
