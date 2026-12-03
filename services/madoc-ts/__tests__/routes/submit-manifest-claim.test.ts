/** @jest-environment node */
import { api } from '../../src/gateway/api.server';
import { submitManifestClaim } from '../../src/routes/projects/submit-manifest-claim';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

function setup() {
  const context = {
    params: { id: 'diaries', manifestId: '17', claimId: 'claim' },
    state: { jwt: { user: { id: 4 }, site: { id: 2 }, scope: ['models.contribute'] } },
    disposableApis: [],
    response: { status: 0 },
  };
  const task = {
    id: 'claim',
    type: 'crowdsourcing-task',
    root_task: 'project-root',
    subject: 'urn:madoc:manifest:17',
    status: 1,
    assignee: { id: 'urn:madoc:user:4' },
  };
  const config = {
    claimGranularity: 'manifest',
    contributionMode: 'annotation',
    shadow: { showCaptureModelOnManifest: false },
    modelPageOptions: { allowEarlyManifestSubmission: true },
  };
  const project = { status: 1, task_id: 'project-root', config };
  const getProject = jest.fn(async () => project);
  const getTask = jest.fn(async () => task);
  const updateTask = jest.fn();
  jest
    .mocked(api.asUser)
    .mockReturnValueOnce({ getProject } as unknown as ReturnType<typeof api.asUser>)
    .mockReturnValueOnce({ getTask, updateTask } as unknown as ReturnType<typeof api.asUser>);

  return {
    context,
    task,
    project,
    config,
    getTask,
    updateTask,
    submit: () => submitManifestClaim(context as unknown as Parameters<typeof submitManifestClaim>[0], jest.fn()),
  };
}

afterEach(() => jest.resetAllMocks());

test.each([1, 4])('puts only the contributor’s manifest claim in review from status %s', async status => {
  const { submit, context, task, updateTask } = setup();
  task.status = status;

  await submit();

  expect(updateTask).toHaveBeenCalledTimes(1);
  expect(updateTask).toHaveBeenCalledWith('claim', { status: 2, status_text: 'in review' });
  expect(context.response.status).toBe(204);
});

test('accepts a retry if the manifest is already in review', async () => {
  const { submit, context, task, updateTask } = setup();
  task.status = 2;

  await submit();

  expect(updateTask).not.toHaveBeenCalled();
  expect(context.response.status).toBe(204);
});

test('rejects an inactive project before loading the claim', async () => {
  const { submit, project, getTask } = setup();
  project.status = 0;

  await expect(submit()).rejects.toMatchObject({ status: 404 });
  expect(getTask).not.toHaveBeenCalled();
});

test.each([
  ['an omitted setting', { modelPageOptions: {} }],
  ['a disabled setting', { modelPageOptions: { allowEarlyManifestSubmission: false } }],
  ['canvas claims', { claimGranularity: 'canvas' }],
  ['transcription mode', { contributionMode: 'transcription' }],
  ['manifest-level capture models', { shadow: { showCaptureModelOnManifest: true } }],
])('rejects early submission with %s', async (_, configOverride) => {
  const { submit, config, getTask, updateTask } = setup();
  Object.assign(config, configOverride);

  await expect(submit()).rejects.toMatchObject({ status: 404 });
  expect(getTask).not.toHaveBeenCalled();
  expect(updateTask).not.toHaveBeenCalled();
});

test.each([
  ['another contributor', { assignee: { id: 'urn:madoc:user:99' } }],
  ['another project', { root_task: 'other-root' }],
  ['another manifest', { subject: 'urn:madoc:manifest:18' }],
  ['a canvas claim', { subject: 'urn:madoc:canvas:24' }],
  ['a structural task', { type: 'crowdsourcing-manifest-task' }],
  ['an unstarted claim', { status: 0 }],
  ['a completed claim', { status: 3 }],
  ['an abandoned claim', { status: -1 }],
])('rejects early submission for %s', async (_, taskOverride) => {
  const { submit, task, updateTask } = setup();
  Object.assign(task, taskOverride);

  await expect(submit()).rejects.toMatchObject({ status: 404 });
  expect(updateTask).not.toHaveBeenCalled();
});
