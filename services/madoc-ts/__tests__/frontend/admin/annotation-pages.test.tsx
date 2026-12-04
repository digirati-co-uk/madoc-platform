/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryCache, ReactQueryCacheProvider } from 'react-query';
import { AnnotationPages } from '../../../src/frontend/admin/features/annotations/AnnotationPages';
import type { AnnotationPageRecord } from '../../../src/iiif/types';

const mockGetAnnotationPages = jest.fn<Promise<{ pages: AnnotationPageRecord[] }>, [number, boolean]>();
const mockDeleteAnnotationPage = jest.fn<Promise<void>, [number, number]>();

jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useApi: () => ({ getAnnotationPages: mockGetAnnotationPages, deleteAnnotationPage: mockDeleteAnnotationPage }),
}));

test('distinguishes removal controls for annotation pages with the same title', async () => {
  const resourceId = 12;
  const pages: AnnotationPageRecord[] = [1, 2].map(id => ({
    id,
    resource_id: resourceId,
    label: 'Imported annotations',
    uri: `https://example.org/annotations/page-${id}.json`,
    source: 'iiif',
    properties: { mode: 'external', status: 'ready', position: id, generation: 1 },
  }));
  mockGetAnnotationPages.mockResolvedValue({ pages: [pages[0]] });
  mockDeleteAnnotationPage.mockResolvedValue(undefined);

  const container = document.createElement('div');
  const root = createRoot(container);
  const cache = new QueryCache({ defaultConfig: { queries: { staleTime: Infinity } } });
  cache.setQueryData(['annotation-pages-summary', resourceId], { pages });
  const providerProps = { queryCache: cache, children: <AnnotationPages resourceId={resourceId} /> };
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

  try {
    act(() => root.render(<ReactQueryCacheProvider {...providerProps} />));

    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove "]'));
    expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual(
      pages.map(page => `Remove ${page.label} (${page.uri})`)
    );

    await act(async () => buttons[1].click());
    expect(mockDeleteAnnotationPage).toHaveBeenCalledTimes(1);
    expect(mockDeleteAnnotationPage).toHaveBeenCalledWith(resourceId, pages[1].id);
  } finally {
    act(() => root.unmount());
    cache.clear();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
