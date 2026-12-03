/** @jest-environment node */
import { api } from '../../src/gateway/api.server';
import { updateSiteConfiguration } from '../../src/routes/admin/update-site-configuration';
import type { ProjectConfiguration } from '../../src/types/schemas/project-configuration';

jest.mock('../../src/gateway/api.server', () => ({ api: { asUser: jest.fn() } }));

const site = 'urn:madoc:site:5';
const project = 'urn:madoc:project:4';

function setup() {
  const siteDefaults = { reviewerPool: [21], keepManifestReviewsTogether: false };
  let overrides: Partial<ProjectConfiguration> = {};
  const getConfiguration = jest.fn(async (_service: string, scope: string[]) => ({
    config:
      scope.length === 1
        ? [{ id: 'site-config', scope: [site], version_id: 1, config_object: siteDefaults }]
        : [{ id: 'project-config', scope: [site, project], version_id: 1, config_object: overrides }],
  }));
  const replaceConfiguration = jest.fn(async (_id: string, _version: string, value: Partial<ProjectConfiguration>) => {
    overrides = value;
  });
  const userApi = {
    getConfiguration,
    replaceConfiguration,
    getSingleConfigurationRaw: jest.fn(async () => ({
      headers: { get: () => '"current"' },
      json: async () => ({ version_id: 1 }),
    })),
  };
  jest.mocked(api.asUser).mockReturnValue(userApi as unknown as ReturnType<typeof api.asUser>);
  const connection = { query: jest.fn() };
  return {
    replaceConfiguration,
    async run(method: string, requestBody?: unknown, version?: string) {
      const context = {
        method,
        requestBody,
        query: { project_id: '4' },
        request: { get: () => (version ? `"${version}"` : undefined) },
        state: { jwt: { user: { id: 7 }, site: { id: 5 }, scope: ['site.admin'] } },
        externalConfig: { defaultSiteConfiguration: { keepManifestReviewsTogether: true } },
        disposableApis: [],
        response: { body: undefined as { version: string } | undefined },
        connection: {
          maybeOne: jest.fn(async () => ({ id: 4 })),
          transaction: (fn: (transaction: typeof connection) => Promise<unknown>) => fn(connection),
        },
      };
      await updateSiteConfiguration(context as unknown as Parameters<typeof updateSiteConfiguration>[0], jest.fn());
      return context.response.body!;
    },
  };
}

test('saving an empty pool and explicit false preserves project overrides until they are reset', async () => {
  const { run } = setup();
  const { version } = await run('GET');
  const updated = await run(
    'PATCH',
    { set: { reviewerPool: [], keepManifestReviewsTogether: false }, unset: [] },
    version
  );
  expect(updated).toMatchObject({
    configuration: { reviewerPool: [], keepManifestReviewsTogether: false },
    overrides: { reviewerPool: [], keepManifestReviewsTogether: false },
    inherited: { reviewerPool: [21], keepManifestReviewsTogether: false },
  });
  const reset = await run(
    'PATCH',
    { set: {}, unset: ['reviewerPool', 'keepManifestReviewsTogether'] },
    updated.version
  );
  expect(reset).toMatchObject({
    configuration: { reviewerPool: [21], keepManifestReviewsTogether: false },
    overrides: {},
  });
});

test.each([{ reviewerPool: [21, 21] }, { reviewerPool: [0, 21] }, { reviewerPool: ['21'] }, { reviewerPool: '21' }])(
  'rejects an invalid pool %j in both settings write paths',
  async ({ reviewerPool }) => {
    const { run, replaceConfiguration } = setup();
    const { version } = await run('GET');
    const error = 'The reviewer pool must contain distinct user IDs';
    await expect(run('PATCH', { set: { reviewerPool }, unset: [] }, version)).rejects.toThrow(error);
    await expect(run('POST', { reviewerPool })).rejects.toThrow(error);
    expect(replaceConfiguration).not.toHaveBeenCalled();
  }
);
