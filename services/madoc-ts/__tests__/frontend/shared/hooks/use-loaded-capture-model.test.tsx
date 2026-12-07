/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryCache, ReactQueryCacheProvider } from 'react-query';
import type { CaptureModel } from '../../../../src/frontend/shared/capture-models/types/capture-model';
import { useLoadedCaptureModel } from '../../../../src/frontend/shared/hooks/use-loaded-capture-model';

const mockApi = { getCaptureModel: jest.fn(), getSiteCanvas: jest.fn() };
jest.mock('../../../../src/frontend/shared/hooks/use-api', () => ({ useApi: () => mockApi }));

function makeModel(id: string, canvasId: number): CaptureModel {
  return {
    id,
    structure: { id: 'structure', label: 'Margin record', type: 'model', fields: [] },
    document: { id: 'document', label: 'Margin record', type: 'entity', properties: {} },
    target: [{ id: `urn:madoc:canvas:${canvasId}`, type: 'Canvas' }],
  };
}

function ModelForCanvas({ modelId, canvasId }: { modelId?: string; canvasId: number }) {
  const [{ captureModel, canvas }] = useLoadedCaptureModel(modelId, undefined, canvasId);
  return <>{captureModel ? `${captureModel.id} on canvas ${canvas?.id}` : 'Loading your model'}</>;
}

test('withholds the previous canvas model until the next canvas is ready for editing', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement('div');
  const root = createRoot(container);
  const queryCache = new QueryCache({ defaultConfig: { queries: { retry: false } } });
  const firstModel = makeModel('first-model', 22);
  const nextModel = makeModel('next-model', 23);
  const nextCanvas = { canvas: { id: 23 } };
  let resolveNextCanvas!: (result: typeof nextCanvas) => void;
  const pendingCanvas = new Promise<typeof nextCanvas>(resolve => {
    resolveNextCanvas = resolve;
  });
  mockApi.getCaptureModel.mockResolvedValueOnce(firstModel).mockResolvedValueOnce(nextModel);
  mockApi.getSiteCanvas.mockResolvedValueOnce({ canvas: { id: 22 } }).mockReturnValueOnce(pendingCanvas);

  async function render(canvasId: number, modelId?: string) {
    const providerProps = { queryCache, children: <ModelForCanvas canvasId={canvasId} modelId={modelId} /> };
    await act(async () => root.render(<ReactQueryCacheProvider {...providerProps} />));
  }

  try {
    await render(22, 'first-model');
    expect(container.textContent).toBe('first-model on canvas 22');

    // Next image changes the canvas before its project model ID is available.
    await render(23);
    expect(container.textContent).toBe('Loading your model');

    // The new model response arrives before the request for its target canvas completes.
    await render(23, 'next-model');
    expect(mockApi.getSiteCanvas).toHaveBeenLastCalledWith(23);
    expect(container.textContent).toBe('Loading your model');

    await act(async () => resolveNextCanvas(nextCanvas));
    expect(container.textContent).toBe('next-model on canvas 23');
  } finally {
    act(() => root.unmount());
    queryCache.clear();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
