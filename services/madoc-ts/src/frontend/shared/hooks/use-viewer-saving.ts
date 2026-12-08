import { Revisions } from '../capture-models/editor/stores/revisions/index';
import { RevisionRequest } from '../capture-models/types/revision-request';
import { useOptionalApi } from './use-api';
import { createContext, useCallback, useContext, useRef } from 'react';
import { useUser } from './use-site';

interface ViewerSavingContextType {
  createRevision?: (req: RevisionRequest, status?: string) => Promise<RevisionRequest> | RevisionRequest;
  updateRevision?: (req: RevisionRequest, status?: string) => Promise<RevisionRequest> | RevisionRequest;
}

export const ViewerSavingContext = createContext<ViewerSavingContextType>({});

ViewerSavingContext.displayName = 'ViewerSaving';

function useViewerSavingContext() {
  return useContext(ViewerSavingContext) || {};
}

export function useViewerSaving(
  afterSave?: (req: RevisionRequest, status: string | undefined) => Promise<void> | void
) {
  const api = useOptionalApi();
  const saveCtx = useViewerSavingContext(); // @todo migrate all API to this.
  const user = useUser();
  const store = Revisions.useStore();
  const resetStructure = Revisions.useStoreActions(a => a.resetStructure);
  const pendingSubmission = useRef<{ local: RevisionRequest; saved: RevisionRequest } | undefined>(undefined);

  return useCallback(
    async (revisionRequest: RevisionRequest, status: string | undefined) => {
      const revisionId = revisionRequest.revision.id;
      const pending = pendingSubmission.current;
      let saved: RevisionRequest | undefined;
      if (status === 'submitted' && pending?.local === revisionRequest) {
        // The revision was saved. Retry the handoff without writing it again.
        saved = pending.saved;
      } else {
        const create = saveCtx?.createRevision || api?.createCaptureModelRevision.bind(api);
        const update = saveCtx?.updateRevision || api?.updateCaptureModelRevision.bind(api);
        const persisted = await store.getActions().persistRevision({
          createRevision: async (req, nextStatus) => {
            const author =
              req.author || (user && { type: 'Person' as const, id: `urn:madoc:user:${user.id}`, name: user.name });
            const request = author ? { ...req, author } : req;
            return create ? create(request, nextStatus) : request;
          },
          updateRevision: async (req, nextStatus) => (update ? update(req, nextStatus) : req),
          revisionId,
          status,
        });
        saved = persisted?.saved;
        if (status === 'submitted' && persisted?.unchangedLocal) {
          pendingSubmission.current = { local: persisted.unchangedLocal, saved: persisted.saved };
        }
      }
      if (!saved) {
        return;
      }
      await afterSave?.(saved, status);
      pendingSubmission.current = undefined;
      if (status === 'submitted') {
        resetStructure();
      }
    },
    [afterSave, api, resetStructure, saveCtx, store, user]
  );
}
