import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import type { SettingsValues } from './settings-model';

interface SettingsDraft {
  values: SettingsValues;
  resets: string[];
  version?: string;
  saving: boolean;
}

const emptyDraft: SettingsDraft = { values: {}, resets: [], saving: false };
type DraftUpdate = (draft: SettingsDraft) => SettingsDraft;

const SettingsDraftsContext = createContext<{
  drafts: Record<string, SettingsDraft>;
  update: (key: string, updater: DraftUpdate) => void;
} | null>(null);

export function SettingsDraftsProvider({ children }: { children: ReactNode }) {
  const [drafts, setDrafts] = useState<Record<string, SettingsDraft>>({});
  const hasDrafts = Object.keys(drafts).length > 0;

  const update = useCallback((key: string, updater: DraftUpdate) => {
    setDrafts(current => {
      const draft = updater(current[key] || emptyDraft);
      const next = { ...current };
      if (draft.saving || draft.resets.length || Object.keys(draft.values).length) {
        next[key] = draft;
      } else {
        delete next[key];
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!hasDrafts) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasDrafts]);

  return <SettingsDraftsContext.Provider value={{ drafts, update }}>{children}</SettingsDraftsContext.Provider>;
}

export function useSettingsDraft(siteId: number, pageId: string, projectId?: string) {
  const context = useContext(SettingsDraftsContext);
  if (!context) throw new Error('SettingsDraftsProvider is required');
  const key = JSON.stringify([siteId, projectId, pageId]);
  const { drafts, update } = context;
  const updateDraft = useCallback((updater: DraftUpdate) => update(key, updater), [key, update]);

  return { draft: drafts[key] || emptyDraft, updateDraft };
}
