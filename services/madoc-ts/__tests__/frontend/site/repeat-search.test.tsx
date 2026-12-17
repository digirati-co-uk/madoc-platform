/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { TextEncoder, TextDecoder } from 'util';

Object.assign(globalThis, { TextEncoder, TextDecoder, IS_REACT_ACT_ENVIRONMENT: true });
import { BrowserRouter } from 'react-router-dom';
import { GlobalSearch } from '../../../src/frontend/shared/form/GlobalSearch';
import { TypesenseSearch } from '../../../src/frontend/site/pages/typesense-search';

const mockQueries: string[] = [];
jest.mock(
  'typesense-instantsearch-adapter',
  () =>
    class {
      searchClient = {
        search: async (requests: Array<{ params: { query: string } }>) => ({
          results: requests.map(({ params }) => {
            mockQueries.push(params.query);
            return {
              hits: [],
              nbHits: 0,
              nbPages: 0,
              page: 0,
              hitsPerPage: 24,
              processingTimeMS: 1,
              query: params.query,
              facets: {},
            };
          }),
        }),
      };
    }
);
jest.mock('react-query', () => ({
  useQuery: ([key]: string[]) => ({
    data: key === 'site-typesense-search-status' ? { available: true, collection: 'resources' } : undefined,
  }),
}));
jest.mock('../../../src/frontend/shared/hooks/use-api-query', () => ({
  apiHooks: { getSiteSearchFacetConfiguration: () => ({}) },
}));
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({ useApi: () => ({}) }));
jest.mock('../../../src/frontend/shared/hooks/use-site', () => ({ useSite: () => ({ slug: 'library' }) }));
jest.mock('../../../src/frontend/site/hooks/use-project', () => ({ useProject: () => ({}) }));
jest.mock('../../../src/frontend/site/hooks/use-route-context', () => ({ useRouteContext: () => ({}) }));
jest.mock('../../../src/frontend/site/features/SiteConfigurationContext', () => ({
  useSiteConfiguration: () => ({ project: { searchOptions: { infiniteScroll: false } } }),
}));
jest.mock('../../../src/frontend/shared/hooks/use-typesense-site-autocomplete', () => ({
  useTypesenseSiteAutocomplete: () => ({}),
}));
jest.mock('../../../src/frontend/site/pages/search', () => ({}));
jest.mock('../../../src/frontend/site/blocks/Breadcrumbs', () => ({ DisplayBreadcrumbs: () => null }));
jest.mock('../../../src/frontend/shared/components/LocaleString', () => ({ LocaleString: () => null }));
jest.mock('../../../src/frontend/site/hooks/use-infinite-action', () => ({}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

test('a second header search replaces the mounted results without a reload', async () => {
  window.history.replaceState({}, '', '/search?fulltext=book');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () =>
      root.render(
        <BrowserRouter>
          <GlobalSearch />
          <TypesenseSearch />
        </BrowserRouter>
      )
    );
    const input = container.querySelector<HTMLInputElement>('input[name="fulltext"]')!;
    const resultsQuery = container.querySelector<HTMLInputElement>('input[type="search"]')!;
    expect(resultsQuery.value).toBe('book');
    expect(mockQueries).toContain('book');
    for (const query of ['mirror', '']) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, query);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await act(async () => {
        input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(new URLSearchParams(window.location.search).get('fulltext')).toBe(query);
      expect(container.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe(query);
      expect(mockQueries.at(-1)).toBe(query);
    }
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
