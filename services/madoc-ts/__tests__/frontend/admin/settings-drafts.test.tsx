/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import {
  SettingsDraftsProvider,
  useSettingsDraft,
} from '../../../src/frontend/admin/pages/settings/settings-drafts';

function DraftPage({ pageId }: { pageId: string }) {
  const { draft, updateDraft } = useSettingsDraft(1, pageId, '23');
  return (
    <>
      <output>{JSON.stringify(draft)}</output>
      <button
        onClick={() =>
          updateDraft(current => ({
            ...current,
            values: { annotationDisplay: 'when-open' },
            resets: ['annotationDisplay'],
            version: current.version ?? `base-${pageId}`,
          }))
        }
      >
        Edit
      </button>
      <button onClick={() => updateDraft(() => ({ values: {}, resets: [], saving: false }))}>Clear</button>
    </>
  );
}

test('drafts and their base versions survive a settings page unmount and clear independently', () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const visit = (pageId: string) =>
    act(() =>
      root.render(
        <SettingsDraftsProvider>
          <DraftPage key={pageId} pageId={pageId} />
        </SettingsDraftsProvider>
      )
    );
  const click = (name: string) =>
    act(() => Array.from(container.querySelectorAll('button')).find(button => button.textContent === name)?.click());
  const currentDraft = () => JSON.parse(container.querySelector('output')?.textContent || '');
  const unloadWarns = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  try {
    visit('contributions');
    click('Edit');
    visit('appearance');
    expect(currentDraft().values).toEqual({});
    expect(unloadWarns()).toBe(true);
    click('Edit');

    visit('contributions');
    expect(currentDraft()).toMatchObject({
      values: { annotationDisplay: 'when-open' },
      resets: ['annotationDisplay'],
      version: 'base-contributions',
    });
    click('Clear');
    expect(unloadWarns()).toBe(true);

    visit('appearance');
    expect(currentDraft().version).toBe('base-appearance');
    click('Clear');
    expect(unloadWarns()).toBe(false);
  } finally {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
