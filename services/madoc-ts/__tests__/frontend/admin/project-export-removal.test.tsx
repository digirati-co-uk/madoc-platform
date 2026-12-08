/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryCache, ReactQueryCacheProvider } from 'react-query';
import type { ExportResourceTask } from '../../../src/gateway/tasks/export-resource-task';
import { ProjectExportSnippet } from '../../../src/frontend/admin/components/ProjectExportSnippet/ProjectExportSnippet';

const mockRemoveProjectExport = jest.fn();
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useOptionalApi: () => ({
    removeProjectExport: mockRemoveProjectExport,
    getProjectExportDownloadUrl: () => '/download',
    getProjectExportErrorsUrl: () => '/errors',
  }),
}));
jest.mock('../../../src/frontend/shared/atoms/TimeAgo', () => ({ TimeAgo: () => null }));
jest.mock('../../../src/frontend/shared/components/RootStatistics', () => ({ RootStatistics: () => null }));
jest.mock('../../../src/frontend/shared/utility/href-link', () => ({ HrefLink: () => null }));

test('requires confirmation before requesting removal and refreshes the list after success', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mockRemoveProjectExport.mockResolvedValue(undefined);
  const confirmation = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const onRefresh = jest.fn();
  const cache = new QueryCache();
  const rootElement = document.body.appendChild(document.createElement('div'));
  const root = createRoot(rootElement);
  const task = {
    id: 'export-task',
    name: 'Reading room export',
    status: 3,
    subject: 'urn:madoc:project:10',
    parameters: [{ runId: 'run-1', output: { type: 'zip', fileName: 'reading-room.zip' } }],
    state: { exportRun: { phase: 'ready', completed: 10, total: 10, failed: 0, artifactReady: true } },
  } as unknown as ExportResourceTask;

  try {
    await act(async () => {
      root.render(
        React.createElement(
          ReactQueryCacheProvider,
          { queryCache: cache },
          <ProjectExportSnippet task={task} allowRemove onRefresh={onRefresh} />
        )
      );
    });
    const button = Array.from(rootElement.querySelectorAll('button')).find(
      item => item.textContent === 'Remove export'
    );
    expect(button).toBeDefined();
    await act(async () => button?.click());
    expect(mockRemoveProjectExport).not.toHaveBeenCalled();
    await act(async () => button?.click());
    expect(confirmation).toHaveBeenCalledTimes(2);
    expect(mockRemoveProjectExport).toHaveBeenCalledWith('10', 'export-task');
    expect(onRefresh).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    cache.clear();
    rootElement.remove();
    confirmation.mockRestore();
  }
});
