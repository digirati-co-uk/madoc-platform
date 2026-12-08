/** @jest-environment node */
import type { ApiClient } from '../../../src/gateway/api';
import { jobHandler } from '../../../src/gateway/tasks/crowdsourcing-task';

test.each([
  ['the final canvas with early submission off', 1, 2, true],
  ['an unfinished canvas with early submission off', 1, 1, false],
  ['the final canvas after early submission', 2, 2, false],
  ['the final canvas after approval', 3, 2, false],
  ['the final canvas after rejection', -1, 2, false],
] as const)('processes %s', async (_, manifestStatus, lastCanvasStatus, shouldSubmitManifest) => {
  const assignee = { id: 'urn:madoc:user:4' };
  const manifestSubject = 'urn:madoc:manifest:17';
  const updateTask = jest.fn();
  const api = {
    getTask: async () => ({
      type: 'crowdsourcing-task',
      status: 2,
      subject: 'urn:madoc:canvas:24',
      subject_parent: manifestSubject,
      root_task: 'project-root',
      assignee,
      state: { reviewTask: 'canvas-review' },
    }),
    getProjects: async () => ({ projects: [{ id: 3 }] }),
    getProject: async () => ({ config: { claimGranularity: 'manifest' } }),
    getManifestStructure: async () => ({ items: [{ id: 23 }, { id: 24 }] }),
    getTaskSubjects: async () => ({
      subjects: [
        { subject: 'urn:madoc:canvas:23', status: 3 },
        { subject: 'urn:madoc:canvas:24', status: lastCanvasStatus },
      ],
    }),
    getTasks: jest
      .fn()
      .mockResolvedValueOnce({
        tasks: [{ id: 'manifest-parent', subject: manifestSubject, type: 'crowdsourcing-manifest-task' }],
      })
      .mockResolvedValueOnce({
        tasks: [
          {
            id: 'manifest-claim',
            subject: manifestSubject,
            type: 'crowdsourcing-task',
            status: manifestStatus,
            assignee,
          },
        ],
      }),
    updateTask,
  };

  await jobHandler('status.2', 'canvas-claim', api as unknown as ApiClient);

  expect(updateTask).toHaveBeenCalledWith('canvas-review', { status: 5, status_text: 'new changes' });
  if (shouldSubmitManifest) {
    expect(updateTask).toHaveBeenCalledWith('manifest-claim', { status: 2, status_text: 'in review' });
  } else {
    expect(updateTask).not.toHaveBeenCalledWith('manifest-claim', expect.anything());
  }
});
