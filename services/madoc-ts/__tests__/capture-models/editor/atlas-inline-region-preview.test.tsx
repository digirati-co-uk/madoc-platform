/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import model from '../../../fixtures/04-selectors/03-nested-selector.json';
import { Revisions } from '../../../src/frontend/shared/capture-models/editor/stores/revisions';
import { useAllSelectors } from '../../../src/frontend/shared/capture-models/editor/stores/selectors/selector-hooks';
import { useTwoLevelInlineMode } from '../../../src/frontend/shared/capture-models/new/hooks/use-two-level-inline-mode';
import type { CaptureModel } from '../../../src/frontend/shared/capture-models/types/capture-model';

function SelectorPreviews({ inline }: { inline: boolean }) {
  const twoLevelMode = useTwoLevelInlineMode();
  const selectors = useAllSelectors('atlas', {}, inline && twoLevelMode);

  return selectors.map(({ props: { id, options } }) => (
    <output key={id} id={id} data-bucket={options.bucket}>
      {options.updateSelectorPreview ? 'preview' : 'no preview'}
    </output>
  ));
}

test('publishes a preview for a nested inline field while keeping its canvas overlay hidden', () => {
  const container = document.createElement('div');
  const root = createRoot(container);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const nestedSelectorId = model.document.properties.person[0].properties.firstName[0].selector.id;
  const render = (inline: boolean) =>
    act(() =>
      root.render(
        <Revisions.Provider captureModel={model as unknown as CaptureModel} initialRevision={model.structure.items[2].id}>
          <SelectorPreviews inline={inline} />
        </Revisions.Provider>
      )
    );

  try {
    render(false);
    const output = `output[id="${nestedSelectorId}"]`;
    expect(container.querySelector(output)?.textContent).toBe('no preview');

    render(true);
    const nested = container.querySelector(output);
    expect(nested?.getAttribute('data-bucket')).toBe('hidden');
    expect(nested?.textContent).toBe('preview');
  } finally {
    act(() => root.unmount());
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
