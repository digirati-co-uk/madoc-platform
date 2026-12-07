/** @jest-environment node */
import cache from 'memory-cache';
import { api } from '../../src/gateway/api.server';
import { getProject } from '../../src/routes/projects/get-project';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

afterEach(() => cache.clear());

test.each([false, true])(
  'reads settled task statistics on every project request (manifest mode %s)',
  async manifestMode => {
    const getTaskStats = jest
      .fn()
      .mockResolvedValueOnce({ total: 1, statuses: { '2': 1 } })
      .mockResolvedValueOnce({
        total: 1,
        statuses: { '3': 1 },
      });
    jest.mocked(api.asUser).mockReturnValue({
      getCollectionStatistics: async () => ({ manifests: 3, canvases: 9 }),
      getProjectConfiguration: async () => ({ shadow: { showCaptureModelOnManifest: manifestMode } }),
      getTaskStats,
    } as unknown as ReturnType<typeof api.asUser>);

    const context = {
      params: { id: 'test-project' },
      state: { jwt: { site: { id: 1 }, user: { service: true }, scope: [] } },
      request: { query: {} },
      response: { body: undefined },
      projects: { getProjectByIdOrSlug: async () => ({ id: 4, task_id: 'project-task', collection_id: 5 }) },
      externalConfig: {},
      annotationStyles: { getProjectAnnotationStyle: async () => null },
    };
    const get = () => getProject(context as unknown as Parameters<typeof getProject>[0], jest.fn());
    const unstarted = manifestMode ? 2 : 8;

    await get();
    expect(context.response.body).toMatchObject({ statistics: { '0': unstarted, '1': 0, '2': 1, '3': 0 } });
    await get();
    expect(context.response.body).toMatchObject({ statistics: { '0': unstarted, '1': 0, '2': 0, '3': 1 } });
    expect(getTaskStats).toHaveBeenCalledTimes(2);
    expect(getTaskStats).toHaveBeenLastCalledWith('project-task', {
      type: 'crowdsourcing-task',
      root: true,
      distinct_subjects: true,
    });
  }
);
