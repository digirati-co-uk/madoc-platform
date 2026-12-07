/** @jest-environment node */
import type { getLocale } from '../../src/routes/locales';

function createWorker() {
  let routes!: typeof import('../../src/routes/locales');
  jest.isolateModules(() => {
    routes = require('../../src/routes/locales');
  });
  return routes.getLocale;
}

test('both locale workers read the saved capture strings on the first request after an update', async () => {
  let savedContent: Record<string, string> = {};
  const workers = [createWorker(), createWorker()].map(handle => {
    const getSavedLocale = jest.fn(async () => ({ content: savedContent }));
    const context = {
      params: { lng: 'nl', ns: 'capture-models' },
      state: { site: { id: 170 }, siteApi: { getLocale: getSavedLocale } },
      set: jest.fn(),
      response: { body: {}, status: 0 },
    };

    return {
      async request() {
        await handle(context as unknown as Parameters<typeof getLocale>[0], jest.fn());
        expect(context.response.status).toBe(200);
        expect(getSavedLocale).toHaveBeenLastCalledWith('nl', 'capture-models', false, true);
        return context.response.body;
      },
      setHeader: context.set,
    };
  });

  expect(await Promise.all(workers.map(worker => worker.request()))).toEqual([{}, {}]);

  savedContent = { 'Accession leaf reference': 'Aanwinstenbladverwijzing' };
  expect(await Promise.all(workers.map(worker => worker.request()))).toEqual([savedContent, savedContent]);

  savedContent = {};
  expect(await Promise.all(workers.map(worker => worker.request()))).toEqual([{}, {}]);
  for (const worker of workers) {
    expect(worker.setHeader).toHaveBeenLastCalledWith('Cache-Control', 'no-store');
  }
});
