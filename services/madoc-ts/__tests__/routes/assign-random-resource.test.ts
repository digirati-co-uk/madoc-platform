/** @jest-environment node */
import { api } from '../../src/gateway/api.server';
import { assignRandomResource } from '../../src/routes/projects/assign-random-resource';
import { NotFound } from '../../src/utility/errors/not-found';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

function setup({ claim = false, scope = ['models.contribute'], scoped = false } = {}) {
  const manifestTask = {
    id: 'manifest-task',
    subtasks: [{ id: 'canvas-task', type: 'crowdsourcing-canvas-task', subject: 'urn:madoc:canvas:10' }],
  };
  const client = {
    getProject: jest.fn().mockResolvedValue({
      id: 4,
      task_id: 'project-task',
      collection_id: 5,
      config: { maxContributionsPerResource: 1 },
    }),
    getCollectionStructure: jest.fn().mockResolvedValue({
      items: [
        { id: 6, type: 'manifest' },
        { id: 7, type: 'manifest' },
      ],
    }),
    getTasks: jest.fn().mockImplementation(async (_page, query) => ({
      tasks: query.subject === 'urn:madoc:manifest:6' ? [manifestTask] : [],
    })),
    getTaskSubjects: jest.fn().mockResolvedValue({ subjects: [] }),
    getTaskById: jest.fn().mockImplementation(async id =>
      id === 'manifest-task'
        ? manifestTask
        : {
            subtasks: [{ type: 'crowdsourcing-task', status: 1, assignee: { id: 'urn:madoc:user:99' } }],
          }
    ),
    getManifestStructure: jest.fn().mockImplementation(async manifestId => ({
      items: [{ id: manifestId === 6 ? 10 : 11, type: 'canvas' }],
    })),
    prepareResourceClaim: jest.fn().mockResolvedValue({}),
    createResourceClaim: jest.fn().mockResolvedValue({ claim: { id: 'new-claim' } }),
  };
  jest.mocked(api.asUser).mockReturnValue(client as unknown as ReturnType<typeof api.asUser>);
  const context = {
    params: { id: '4' },
    requestBody: { type: 'canvas', claim, manifestId: scoped ? '6' : undefined },
    state: { jwt: { site: { id: 1 }, user: { id: 2 }, scope } },
    disposableApis: [],
    response: { body: undefined },
  };
  const run = () => assignRandomResource(context as unknown as Parameters<typeof assignRandomResource>[0], jest.fn());
  return { client, context, run };
}

afterEach(() => jest.restoreAllMocks());

test('navigation skips a full canvas and finds work in the next manifest without preparing a claim', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  const { client, context, run } = setup();

  await run();

  expect(context.response.body).toMatchObject({ manifest: 7, canvas: { id: 11 }, claim: null });
  expect(client.prepareResourceClaim).not.toHaveBeenCalled();
  expect(client.createResourceClaim).not.toHaveBeenCalled();
});

test('an exhausted manifest returns no work and an unexpected lookup failure propagates', async () => {
  const { client, context, run } = setup({ scoped: true });
  await run();
  expect(context.response.body).toEqual({ remainingTasks: 0, claim: null });

  client.getTaskById.mockRejectedValueOnce(new Error('Tasks unavailable'));
  await expect(run()).rejects.toThrow('Tasks unavailable');
});

test('claiming still checks contribution permissions and prepares the requested claim', async () => {
  await expect(setup({ claim: true, scope: ['site.view'] }).run()).rejects.toThrow(NotFound);

  const { client, context, run } = setup({ claim: true, scoped: true });
  await run();

  expect(client.prepareResourceClaim).toHaveBeenCalledWith(4, { manifestId: 6, canvasId: 10 });
  expect(client.createResourceClaim).toHaveBeenCalledWith(4, { manifestId: 6, canvasId: 10 });
  expect(context.response.body).toMatchObject({ claim: { id: 'new-claim' } });
});
