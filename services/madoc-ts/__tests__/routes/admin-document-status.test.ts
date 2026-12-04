/** @jest-environment node */
import i18next from 'i18next';
import { Readable } from 'stream';
import { render } from '../../src/frontend/admin/server';
import { createBackend } from '../../src/middleware/i18n/i18next.server';
import { adminFrontend } from '../../src/routes/frontend/admin-frontend';

jest.mock('../../src/frontend/admin/server', () => ({ render: jest.fn() }));
jest.mock('../../src/middleware/i18n/i18next.server', () => ({ createBackend: jest.fn() }));

test.each([
  { notFound: false, expectedStatus: 200 },
  { notFound: true, expectedStatus: 404 },
])('serves the admin document with status $expectedStatus', async ({ notFound, expectedStatus }) => {
  const instance = i18next.createInstance();
  const translate = await instance.init({ lng: 'en', resources: {} });
  jest.mocked(createBackend).mockResolvedValue([translate, instance]);
  jest.mocked(render).mockResolvedValue({
    type: 'document',
    notFound,
    language: instance.language,
    htmlAttributes: '',
    bodyAttributes: '',
    head: '',
    bodyPrefix: '',
    bodyStream: Readable.from(['<h1>Collection</h1>']),
    bodySuffix: '',
  } as unknown as Awaited<ReturnType<typeof render>>);

  const context = {
    params: { slug: 'default' },
    state: {
      jwt: { token: 'token', site: { id: 1 }, user: { id: 2 }, scope: ['site.admin'] },
      site: { id: 1, slug: 'default', config: {} },
      cachedApi: async () => ({ defaultLanguage: 'en', displayLanguages: [], localisations: [] }),
    },
    query: {},
    cookies: { get: jest.fn() },
    res: { once: jest.fn() },
    req: { url: '/s/default/admin/collections/7' },
    siteManager: { getUserFromJwt: async () => ({ id: 2 }), getSystemConfig: async () => ({}) },
    pluginManager: { listPlugins: () => [] },
    adminTemplate: '<html><head><!--ssr-head--></head><body><!--ssr-outlet--></body></html>',
    response: { status: 200, body: undefined },
  };
  const request = context as unknown as Parameters<typeof adminFrontend>[0];
  await adminFrontend(request, jest.fn());
  if (typeof request.staticPage !== 'function') throw new Error('Expected a deferred admin document');
  const result = await request.staticPage('token');
  if (!result || typeof result === 'string') throw new Error('Expected a streaming admin document');

  let html = '';
  for await (const chunk of result.stream) html += chunk.toString();
  expect(context.response.status).toBe(expectedStatus);
  expect(html).toContain('<h1>Collection</h1>');
});
