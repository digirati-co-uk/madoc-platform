import { getValue } from '@iiif/helpers/i18n';
import type { InternationalString } from '@iiif/presentation-3';

/** Backend limit for `manifestIds` on a standard export. */
export const MAX_SCOPED_MANIFESTS = 500;

export interface ScopeItem {
  id: number;
  label: InternationalString;
}

export type ExportScope =
  { type: 'project' } | { type: 'collection'; collection?: ScopeItem } | { type: 'manifests'; manifests: ScopeItem[] };

export interface ScopeSelection {
  manifestIds?: number[];
  collectionId?: number;
}

export const WHOLE_PROJECT: ExportScope = { type: 'project' };

/** Returns the request selection for a scope, or `null` when the scope is not complete yet. */
export function getScopeSelection(scope: ExportScope): ScopeSelection | null {
  switch (scope.type) {
    case 'project':
      return {};
    case 'collection':
      return scope.collection ? { collectionId: scope.collection.id } : null;
    case 'manifests':
      return scope.manifests.length ? { manifestIds: scope.manifests.map(m => m.id) } : null;
  }
}

function describeItem(kind: string, item: ScopeItem): string {
  const name = getValue(item.label)?.trim();
  return name ? `${kind} “${name}” (#${item.id})` : `${kind} ${item.id}`;
}

export function getScopeLabel(projectId: string | number, scope: ExportScope): string {
  switch (scope.type) {
    case 'collection':
      return scope.collection
        ? `Standard export of ${describeItem('collection', scope.collection)} in project ${projectId}`
        : `Standard export of a collection in project ${projectId}`;
    case 'manifests':
      return scope.manifests.length === 1
        ? `Standard export of ${describeItem('manifest', scope.manifests[0])} in project ${projectId}`
        : `Standard export of ${scope.manifests.length} manifests in project ${projectId}`;
    default:
      return `Standard export of project ${projectId}`;
  }
}

/** Why the export cannot start yet, or undefined when the scope is complete. */
export function getScopeProblem(scope: ExportScope): string | undefined {
  if (getScopeSelection(scope)) return undefined;
  return scope.type === 'collection' ? 'Choose a collection to export.' : 'Select at least one manifest to export.';
}
