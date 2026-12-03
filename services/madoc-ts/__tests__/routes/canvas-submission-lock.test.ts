/** @jest-environment node */
import { defaultSiteConfiguration } from '../../config.json';
import { api } from '../../src/gateway/api.server';
import type { BaseTask } from '../../src/gateway/tasks/base-task';
import {
  createResourceClaim,
  prepareResourceClaim,
  type ResourceClaim,
} from '../../src/routes/projects/create-resource-claim';
import { updateResourceClaim } from '../../src/routes/projects/update-resource-claim';
import type { ProjectConfiguration } from '../../src/types/schemas/project-configuration';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

const existingCanvasClaim: BaseTask = {
  id: 'user-canvas-task',
  type: 'crowdsourcing-task',
  name: 'Canvas contribution',
  status: 2,
  subject: 'urn:madoc:canvas:6',
  assignee: { id: 'urn:madoc:user:2' },
  state: { revisionId: 'submitted-revision' },
  root_task: 'project-task',
};

function setup<T>(requestBody: T, options: Partial<ProjectConfiguration> = {}, tasks = [existingCanvasClaim]) {
  const userManifestClaim = {
    id: 'user-manifest-task',
    type: 'crowdsourcing-task',
    status: 1,
    subject: 'urn:madoc:manifest:5',
    assignee: { id: 'urn:madoc:user:2' },
    root_task: 'project-task',
  };
  const manifestTask = { id: 'manifest-task', type: 'crowdsourcing-manifest-task', subject: 'urn:madoc:manifest:5' };
  const canvasTask = { id: 'canvas-task', type: 'crowdsourcing-canvas-task', subject: 'urn:madoc:canvas:6' };
  const userApi = {
    getProject: jest.fn().mockResolvedValue({ id: 4, task_id: 'project-task', status: 1 }),
    getProjectConfiguration: jest.fn().mockResolvedValue({
      claimGranularity: 'manifest',
      maxContributionsPerResource: 1,
      modelPageOptions: { preventContributionAfterSubmission: true },
      ...options,
    }),
    getManifestCollections: jest.fn().mockResolvedValue({ collections: [] }),
    getTaskById: jest.fn((id: string) => {
      const taskById = {
        'project-task': { id, subtasks: [manifestTask] },
        'manifest-task': { ...manifestTask, subtasks: [userManifestClaim, canvasTask] },
        'canvas-task': { ...canvasTask, state: {}, subtasks: tasks },
        'user-manifest-task': userManifestClaim,
        'user-canvas-task': tasks[0],
      };
      return Promise.resolve(taskById[id as keyof typeof taskById]);
    }),
    updateTask: jest.fn().mockResolvedValue(existingCanvasClaim),
    addSubtasks: jest.fn().mockResolvedValue({ id: 'new-task', status: 1 }),
    getAllCaptureModels: jest.fn().mockResolvedValue([{ id: 'canvas-model' }]),
    getCaptureModel: jest.fn().mockResolvedValue({ id: 'canvas-model', structure: { label: 'Canvas model' } }),
  };

  (api.asUser as jest.Mock).mockReturnValue(userApi);
  const context = {
    externalConfig: { defaultSiteConfiguration },
    params: { id: '4', claimId: 'user-canvas-task' },
    requestBody,
    state: { jwt: { site: { id: 1 }, user: { id: 2 }, scope: ['models.contribute'] } },
    connection: {
      query: jest.fn().mockResolvedValue({ rowCount: 1 }),
      one: jest.fn().mockResolvedValue({ task_id: 'project-task', capture_model_id: 'project-model' }),
    },
    siteManager: { getSiteUserById: jest.fn().mockResolvedValue({ id: 2, name: 'Contributor' }) },
    response: {},
  };
  return { context, userApi, userManifestClaim };
}

function canvasClaim(claim: Partial<ResourceClaim> = {}): ResourceClaim {
  return { canvasId: 6, manifestId: 5, ...claim };
}

describe('canvas contribution awaiting review', () => {
  test.each(['manifest', 'canvas'] as const)('blocks a second revision at %s claim granularity', async granularity => {
    const { context, userApi } = setup(canvasClaim({ status: 2, revisionId: 'second-revision' }), {
      claimGranularity: granularity,
    });

    await expect(
      createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn())
    ).rejects.toThrow('Cannot update task in review');
    expect(userApi.addSubtasks).not.toHaveBeenCalled();
    expect(userApi.updateTask).not.toHaveBeenCalled();
    expect(userApi.getAllCaptureModels).not.toHaveBeenCalled();
  });

  test('does not let prepare start a new revision but still allows the existing model to open', async () => {
    const { context, userApi } = setup(canvasClaim({ revisionId: 'second-revision' }));
    const request = context as unknown as Parameters<typeof prepareResourceClaim>[0];

    await expect(prepareResourceClaim(request, jest.fn())).rejects.toThrow('Cannot update task in review');
    expect(userApi.getAllCaptureModels).not.toHaveBeenCalled();

    context.requestBody = canvasClaim();
    await prepareResourceClaim(request, jest.fn());
    expect(context.response).toMatchObject({ body: { model: { id: 'canvas-model' }, claim: existingCanvasClaim } });
  });

  test('rejects sending the same canvas revision back to draft', async () => {
    const { context, userApi } = setup(canvasClaim({ status: 1, revisionId: 'submitted-revision' }));

    await expect(
      createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn())
    ).rejects.toThrow('Cannot update task in review');
    expect(userApi.updateTask).not.toHaveBeenCalled();
  });

  test('allows retrying the same submitted request without changes', async () => {
    const { context, userApi } = setup(canvasClaim({ status: 2, revisionId: 'submitted-revision' }));

    await createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn());
    expect(context.response).toMatchObject({ body: { claim: existingCanvasClaim } });
    expect(userApi.addSubtasks).not.toHaveBeenCalled();
    expect(userApi.updateTask).not.toHaveBeenCalled();
  });

  test('lets the contributor resubmit the revision after changes were requested', async () => {
    const { context, userApi } = setup(canvasClaim({ status: 2, revisionId: 'submitted-revision' }), {}, [
      { ...existingCanvasClaim, status: 4 },
    ]);

    await createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn());
    expect(userApi.updateTask).toHaveBeenCalledWith(existingCanvasClaim.id, { status: 2, status_text: 'Submitted' });
  });

  test('lets the contributor submit a canvas draft while the manifest claim is in review', async () => {
    const { context, userApi, userManifestClaim } = setup(
      canvasClaim({ status: 2, revisionId: 'submitted-revision' }),
      { modelPageOptions: { allowEarlyManifestSubmission: true, preventContributionAfterSubmission: true } },
      [{ ...existingCanvasClaim, status: 1 }]
    );
    userManifestClaim.status = 2;

    await createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn());
    expect(userApi.updateTask).toHaveBeenCalledTimes(1);
    expect(userApi.updateTask).toHaveBeenCalledWith(existingCanvasClaim.id, { status: 2, status_text: 'Submitted' });
  });

  test.each([
    ['a submission from another canvas', {}, { ...existingCanvasClaim, subject: 'urn:madoc:canvas:7' }],
    ['another contributor', {}, { ...existingCanvasClaim, assignee: { id: 'urn:madoc:user:7' } }],
    ['an accepted contribution', {}, { ...existingCanvasClaim, status: 3 }],
    ['the setting off', { modelPageOptions: { preventContributionAfterSubmission: false } }, existingCanvasClaim],
  ] as const)('does not apply the in-review restriction to %s', async (_, config, task) => {
    // An active manifest assignment allows work on other canvases. The examples
    // differ only in whether this contributor has a locked task on this canvas.
    const { context, userApi } = setup(canvasClaim({ revisionId: 'new-revision', status: 1 }), config, [task]);

    await createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn());
    expect(userApi.addSubtasks).toHaveBeenCalledWith(
      expect.objectContaining({ subject: 'urn:madoc:canvas:6' }),
      'canvas-task'
    );
  });

  test('lets the contributor undo a transcription usability marker', async () => {
    const { context, userApi } = setup(canvasClaim({ status: 1 }), {}, [{ ...existingCanvasClaim, state: {} }]);

    await createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn());
    expect(userApi.updateTask).toHaveBeenCalledWith(existingCanvasClaim.id, { status: 1, status_text: 'In progress' });
  });

  test.each([
    ['one submission per resource', { preventMultipleUserSubmissionsPerResource: true }, 3],
    ['no contributions after rejection', { preventContributionAfterRejection: true }, -1],
  ] as const)('applies %s even with a manifest assignment', async (_, modelPageOptions, status) => {
    const { context, userApi } = setup(
      canvasClaim({ status: 1, revisionId: 'second-revision' }),
      { modelPageOptions },
      [{ ...existingCanvasClaim, status }]
    );

    await expect(
      createResourceClaim(context as unknown as Parameters<typeof createResourceClaim>[0], jest.fn())
    ).rejects.toThrow('Maximum number of contributors reached');
    expect(userApi.addSubtasks).not.toHaveBeenCalled();
  });

  test.each([
    ['reopening the submission', { status: 1, revisionId: 'submitted-revision' }],
    ['replacing the revision without changing the submitted status', { status: 2, revisionId: 'different-revision' }],
    ['clearing the submitted revision', { status: 2, revisionId: '' }],
  ])('blocks %s in the separate claim update route', async (_, requestBody) => {
    const { context, userApi } = setup(requestBody);

    await expect(
      updateResourceClaim(context as unknown as Parameters<typeof updateResourceClaim>[0], jest.fn())
    ).rejects.toThrow('Cannot update task in review');
    expect(userApi.updateTask).not.toHaveBeenCalled();
  });

  test('a submitted canvas claim must use its own project settings', async () => {
    const { context, userApi } = setup({ status: 1 });
    userApi.getProject.mockResolvedValueOnce({ id: 7, task_id: 'other-project-task' });

    await expect(
      updateResourceClaim(context as unknown as Parameters<typeof updateResourceClaim>[0], jest.fn())
    ).rejects.toMatchObject({ status: 404 });
    expect(userApi.getProjectConfiguration).not.toHaveBeenCalled();
    expect(userApi.updateTask).not.toHaveBeenCalled();
  });
});

test.each([false, true])('the legacy claim update enforces early manifest submission setting %s', async enabled => {
  const { context, userApi } = setup({ status: 2 }, { modelPageOptions: { allowEarlyManifestSubmission: enabled } });
  context.params.claimId = 'user-manifest-task';
  const result = updateResourceClaim(context as unknown as Parameters<typeof updateResourceClaim>[0], jest.fn());

  if (enabled) {
    await result;
    expect(userApi.updateTask).toHaveBeenCalledWith('user-manifest-task', { status: 2, status_text: 'in review' });
  } else {
    await expect(result).rejects.toMatchObject({ status: 404 });
    expect(userApi.updateTask).not.toHaveBeenCalled();
  }
});

test('the legacy claim update rejects a string status before sending it to the task service', async () => {
  const { context, userApi } = setup({ status: '2' });
  context.params.claimId = 'user-manifest-task';

  await expect(
    updateResourceClaim(context as unknown as Parameters<typeof updateResourceClaim>[0], jest.fn())
  ).rejects.toThrow('Invalid status');
  expect(userApi.updateTask).not.toHaveBeenCalled();
});

test('the legacy claim update does not let a contributor approve their own manifest claim', async () => {
  const { context, userApi } = setup({ status: 3 }, { modelPageOptions: { allowEarlyManifestSubmission: false } });
  context.params.claimId = 'user-manifest-task';
  context.state.jwt.scope.push('tasks.progress', 'models.revision');

  await expect(
    updateResourceClaim(context as unknown as Parameters<typeof updateResourceClaim>[0], jest.fn())
  ).rejects.toMatchObject({ status: 404 });
  expect(userApi.updateTask).not.toHaveBeenCalled();
});
