/** @jest-environment jsdom */

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { useCanvasUserTasks } from '../../../src/frontend/site/hooks/use-canvas-user-tasks';
import { ViewerSavingContext } from '../../../src/frontend/shared/hooks/use-viewer-saving';
import { Revisions } from '../../../src/frontend/shared/capture-models/editor/stores/revisions';
import { registerField } from '../../../src/frontend/shared/capture-models/plugin-api/global-store';
import { RevisionRequest } from '../../../src/frontend/shared/capture-models/types/revision-request';
import { DefaultSubmitButton } from '../../../src/frontend/shared/capture-models/new/components/DefaultSubmitButton';
import { SubmitWithoutPreview } from '../../../src/frontend/shared/capture-models/new/components/SubmitWithoutPreview';

const mockClaim = jest.fn();
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useOptionalApi: () => undefined,
  useApi: () => ({ getIsServer: () => false, getCurrentUser: () => ({}), createResourceClaim: mockClaim }),
}));
jest.mock('../../../src/frontend/shared/hooks/use-site', () => ({ useUser: () => undefined }));
jest.mock('../../../src/frontend/site/hooks/use-route-context', () => ({
  useRouteContext: () => ({ projectId: 172, manifestId: 134195, canvasId: 134243 }),
}));
jest.mock('../../../src/frontend/site/features/SiteConfigurationContext', () => ({
  useSiteConfiguration: () => ({ project: { claimGranularity: 'canvas' } }),
}));
jest.mock('../../../src/frontend/site/hooks/use-project-canvas-tasks', () => ({ useProjectCanvasTasks: () => ({}) }));
jest.mock('../../../src/frontend/site/hooks/use-manifest-user-tasks', () => ({ useManifestUserTasks: () => ({}) }));
jest.mock('../../../src/frontend/site/hooks/use-invalidate-after-submission', () => ({
  useInvalidateAfterSubmission: () => async () => {},
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('../../../src/frontend/shared/navigation/Button', () => ({
  Button: ({
    children,
    disabled,
    onClick,
    'data-cy': dataCy,
  }: React.ComponentProps<'button'> & { 'data-cy'?: string }) => (
    <button disabled={disabled} onClick={onClick} data-cy={dataCy}>
      {children}
    </button>
  ),
  ButtonRow: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('../../../src/frontend/shared/components/Modal', () => ({
  ModalButton: ({
    render,
    renderFooter,
  }: {
    render: () => React.ReactNode;
    renderFooter: (props: { close: () => void }) => React.ReactNode;
  }) => (
    <div>
      {render()}
      {renderFooter({ close: () => {} })}
    </div>
  ),
}));
jest.mock('../../../src/frontend/shared/utility/href-link', () => ({ HrefLink: 'a' }));
jest.mock('../../../src/frontend/shared/capture-models/new/hooks/use-deselect-revision', () => ({
  useDeselectRevision: () => {
    const deselect = Revisions.useStoreActions(actions => actions.deselectRevision);
    return () => deselect({ revisionId: 'revision' });
  },
}));
jest.mock('../../../src/frontend/shared/capture-models/new/components/EditorSlots', () => ({
  useSlotContext: () => ({
    configuration: {},
    PreviewSubmission: () => <div>Preview</div>,
    PostSubmission: () => <div>Contribution submitted</div>,
  }),
}));

const correction = 'Dit is de verbeterde transcriptie.';
registerField({
  type: 'text-field',
  label: 'Text field',
  description: 'Plain text',
  defaultValue: '',
  defaultProps: {},
  allowMultiple: false,
  Component: () => null,
  Editor: () => null,
  TextPreview: () => null,
});

const revision: RevisionRequest = {
  captureModelId: 'model',
  source: 'structure',
  document: {
    id: 'document',
    type: 'entity',
    label: 'Diary page',
    properties: {
      transcriptie: [{ id: 'field', type: 'text-field', label: 'Transcriptie', value: correction }],
    },
  },
  revision: { id: 'revision', status: 'draft', fields: ['transcriptie'] },
};

const saveSubmission = async (request: RevisionRequest): Promise<RevisionRequest> => ({
  ...request,
  revision: { ...request.revision, status: 'submitted' },
});

describe.each([DefaultSubmitButton, SubmitWithoutPreview])('Contribution submission with %p', SubmitButton => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const create = jest.fn();
  const update = jest.fn();

  function Editor({ unsaved }: { unsaved: boolean }) {
    const { updateClaim } = useCanvasUserTasks();
    const store = Revisions.useStore();
    const current = Revisions.useStoreState(state => state.currentRevision);
    React.useEffect(() => {
      const { importRevision, selectRevision, createRevision } = store.getActions();
      importRevision({ revisionRequest: revision });
      if (unsaved) {
        createRevision({ revisionId: revision.revision.id, cloneMode: 'FORK_ALL_VALUES' });
      } else {
        selectRevision({ revisionId: revision.revision.id });
      }
    }, [store, unsaved]);

    return (
      <ViewerSavingContext.Provider value={{ createRevision: create, updateRevision: update }}>
        <div data-testid="transcription">
          {current?.document.properties.transcriptie.map(field => ('value' in field ? field.value : null))}
        </div>
        <SubmitButton afterSave={updateClaim} />
      </ViewerSavingContext.Provider>
    );
  }

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    update.mockReset().mockImplementation(saveSubmission);
    create.mockReset().mockImplementation(saveSubmission);
    mockClaim.mockReset().mockResolvedValue({});
    container = document.createElement('div');
    root = createRoot(container);
  });

  async function renderEditor(unsaved = false) {
    await act(async () => {
      root.render(
        <Revisions.Provider>
          <Editor unsaved={unsaved} />
        </Revisions.Provider>
      );
    });
  }

  afterEach(async () => {
    await act(async () => root.unmount());
    jest.restoreAllMocks();
  });

  async function submit() {
    await act(async () => container.querySelector<HTMLButtonElement>('[data-cy="publish-button"]')?.click());
  }

  function expectCorrectionAndError() {
    expect(container.querySelector('[data-testid="transcription"]')?.textContent).toBe(correction);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Error - Unable to save your submission');
    expect(container.textContent).not.toContain('Contribution submitted');
  }

  it('keeps the revision selected and offers a retry when saving fails', async () => {
    await renderEditor();
    update.mockRejectedValueOnce(new Error('Revision save failed'));
    await submit();
    expectCorrectionAndError();
    expect(mockClaim).not.toHaveBeenCalled();

    await submit();
    expect(update).toHaveBeenCalledTimes(2);
    expect(mockClaim).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="transcription"]')?.textContent).toBe('');
  });

  it('retries the failed review handoff with the saved revision and without rewriting it', async () => {
    await renderEditor(true);
    mockClaim.mockRejectedValueOnce(new Error('Claim update failed'));
    await submit();
    expectCorrectionAndError();

    await submit();
    expect(create).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled();
    const revisionId = create.mock.calls[0][0].revision.id;
    expect(mockClaim.mock.calls).toEqual(
      Array.from({ length: 2 }, () => [172, { canvasId: 134243, manifestId: 134195, revisionId, status: 2 }])
    );
    expect(container.querySelector('[data-testid="transcription"]')?.textContent).toBe('');
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
