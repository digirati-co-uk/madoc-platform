/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryCache, ReactQueryCacheProvider } from 'react-query';
import { manifestCsvContributionsExport } from '../../../src/extensions/project-export/export-configs/manifest/manifest-csv-contributions-export';
import { ManifestExport } from '../../../src/frontend/admin/pages/content/manifests/manifest-export';
import '../../../src/frontend/shared/capture-models/editor/input-types/AutocompleteField';
import type { AutocompleteFieldProps } from '../../../src/frontend/shared/capture-models/editor/input-types/AutocompleteField/AutocompleteField';
import '../../../src/frontend/shared/capture-models/editor/input-types/CheckboxField';
import { createDownload } from '../../../src/utility/create-download';

const mockRequest = jest.fn(async (path: string) => ({
  completions: path.includes('projects-autocomplete')
    ? [
        { uri: 'urn:madoc:project:1', label: 'First project' },
        { uri: 'urn:madoc:project:2', label: 'Second project' },
      ]
    : [{ uri: 'shared-key', label: path.includes('/projects/1/') ? 'First entity' : 'Second entity' }],
}));
const mockApi = { request: mockRequest };
jest.mock('../../../src/frontend/shared/capture-models/editor/input-types/AutocompleteField/AutocompleteField', () => ({
  AutocompleteField: function TestAutocomplete({
    dataSource,
    outputIdAsString,
    updateValue,
    value,
  }: AutocompleteFieldProps & {
    updateValue: (value: string | { uri: string; label: string } | undefined) => void;
  }) {
    const [options, setOptions] = React.useState<Array<{ uri: string; label: string }>>([]);
    React.useEffect(() => {
      mockRequest(dataSource.replace('madoc-api://', '/api/madoc/')).then(result => setOptions(result.completions));
    }, [dataSource]);
    return (
      <select
        value={(typeof value === 'string' ? value : value?.uri) || ''}
        onChange={event => {
          const option = options.find(item => item.uri === event.currentTarget.value);
          updateValue(outputIdAsString ? option?.uri : option);
        }}
      >
        <option value="">Select option</option>
        {options.map(option => (
          <option key={option.uri} value={option.uri}>
            {option.label}
          </option>
        ))}
      </select>
    );
  },
}));

jest.mock('react-router-dom', () => ({ useParams: () => ({ id: '37702' }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (text: string) => text, i18n: { language: 'en' } }) }));
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useApi: () => mockApi,
  useOptionalApi: () => mockApi,
}));
jest.mock('../../../src/frontend/shared/hooks/use-data', () => ({
  usePaginatedData: () => ({ resolvedData: undefined }),
  useData: () => ({ data: undefined }),
}));
jest.mock('../../../src/frontend/shared/hooks/use-project-exports', () => ({
  useProjectExports: (type: string) => (type === 'manifest' ? [manifestCsvContributionsExport] : []),
}));
jest.mock('../../../src/frontend/admin/molecules/Pagination', () => ({ Pagination: () => null }));
jest.mock('../../../src/frontend/admin/pages/content/manifests/manifest-canvases', () => ({
  ManifestCanvases: () => null,
}));
jest.mock('../../../src/frontend/admin/pages/content/manifests/manifest-projects', () => ({
  ManifestProjects: () => null,
}));
jest.mock('../../../src/frontend/admin/pages/content/manifests/manifest-standard-export', () => ({
  ManifestStandardExport: () => null,
}));
jest.mock('../../../src/utility/create-download', () => ({ createDownload: jest.fn() }));

test('Update applies the latest project and clears the previous entity before previewing and downloading CSV', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.useFakeTimers();
  const cache = new QueryCache();
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  const exportData = jest
    .spyOn(manifestCsvContributionsExport, 'exportData')
    .mockImplementation(async (subject, { config }) => {
      const uri = typeof config?.project_id === 'string' ? config.project_id : config?.project_id?.uri;
      if (!uri) return [];
      const project = uri.split(':').pop();
      return [
        {
          path: `/manifests/${subject.id}/csv/${project}/contributions.csv`,
          text: true,

          content: {
            type: 'text',
            value: `project,entity\nProject ${project},${config?.entity || 'All entities'}`,
            contentType: 'text/csv',
          },
        },
      ];
    });

  const button = (label: string) =>
    Array.from(container.querySelectorAll('button')).find(item => item.textContent?.trim().startsWith(label))!;
  const choose = async (index: number, optionLabel: string) => {
    const input = container.querySelectorAll('select')[index];
    const option = Array.from(input.options).find(item => item.textContent === optionLabel)!;
    await act(async () => {
      input.value = option.value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(input.selectedOptions[0]?.textContent).toBe(optionLabel);
  };
  const update = async () => {
    await act(async () => button('Update').click());
    await act(async () => {
      jest.advanceTimersByTime(0);
    });
  };

  try {
    await act(async () =>
      root.render(React.createElement(ReactQueryCacheProvider, { queryCache: cache }, <ManifestExport />))
    );
    await act(async () => button('Contributions CSV per manifest').click());
    await choose(0, 'First project');
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    await update();
    await choose(1, 'First entity');
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    await update();
    expect(container.querySelector('.file-preview')?.textContent).toContain('shared-key');

    await choose(0, 'Second project');
    await update();
    const [project, entity] = Array.from(container.querySelectorAll('select'));
    expect(project.selectedOptions[0]?.textContent).toBe('Second project');
    expect(entity.value).toBe('');
    expect(mockRequest).toHaveBeenCalledWith('/api/madoc/projects/2/model-autocomplete');
    expect(exportData).toHaveBeenLastCalledWith(
      { type: 'manifest', id: 37702 },
      expect.objectContaining({
        config: expect.objectContaining({
          project_id: expect.objectContaining({ uri: 'urn:madoc:project:2' }),
          entity: '',
        }),
      })
    );
    expect(container.querySelector('.file-preview')?.textContent).toContain('/csv/2/contributions.csv');
    expect(container.textContent).not.toContain('/csv/1/contributions.csv');
    button('Download').click();
    expect(createDownload).toHaveBeenCalledWith(
      'project,entity\nProject 2,All entities',
      'contributions.csv',
      'text/csv'
    );
  } finally {
    await act(async () => root.unmount());
    container.remove();
    cache.clear();
    exportData.mockRestore();
    jest.useRealTimers();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
