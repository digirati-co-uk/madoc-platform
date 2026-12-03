import type { ExportPlan, ExportResourceRequest } from './types';

export const STANDARD_EXPORT_PRESET = 'standard-v1';

export interface StandardExportSelection {
  includeContributions?: boolean;
  manifestIds?: number[];
  collectionId?: number;
}

export interface ProjectExportRunState {
  phase: 'queued' | 'exporting' | 'packaging' | 'ready' | 'partial' | 'failed';
  completed: number;
  total: number;
  failed: number;
  artifactReady: boolean;
  retryOf?: string;
}

export type ProjectExportCreateInput = { label: string; summary?: string } & (
  | ({ preset: typeof STANDARD_EXPORT_PRESET; request?: never } & StandardExportSelection)
  | { preset?: never; request: Omit<ExportResourceRequest, 'subject' | 'context'> }
);

export function standardExportPlan(includeContributions: boolean): ExportPlan {
  return {
    project: [
      ['standard-project-metadata', {}],
      ...(includeContributions ? [['standard-contributions', {}] as [string, object]] : []),
    ],
    manifest: [['standard-manifest-metadata', {}]],
    canvas: [
      ['canvas-api-export', {}],
      ['canvas-model-export', { format: 'json', reviews: false }],
      ['canvas-model-export', { format: 'capture-model', reviews: false, redactContributors: true }],
      ['canvas-annotation-export', { format: 'w3c-annotation', include_unlocated: true }],
    ],
  };
}
