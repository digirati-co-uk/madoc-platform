import React from 'react';
import { useQuery } from 'react-query';
import { useApi } from '../../../shared/hooks/use-api';
import { SmallButton } from '../../../shared/navigation/Button';
import { CollectionPicker } from './collection-picker';
import { ManifestPicker } from './manifest-picker';
import { ExportScope, WHOLE_PROJECT } from './scope';

export interface ExportScopeFieldProps {
  projectId: string | number;
  scope: ExportScope;
  disabled?: boolean;
  onChange: (scope: ExportScope) => void;
}

const OPTIONS: Array<{ type: ExportScope['type']; label: string }> = [
  { type: 'project', label: 'Whole project' },
  { type: 'collection', label: 'One collection' },
  { type: 'manifests', label: 'Selected manifests' },
];

/** Lets the user narrow a standard export to a collection or a hand-picked set of manifests. */
export function ExportScopeField({ projectId, scope, disabled, onChange }: ExportScopeFieldProps) {
  const api = useApi();
  // Only needed once a narrower scope is chosen; the project record gives us the collection to list from.
  const {
    data: project,
    status,
    refetch,
  } = useQuery(['standard-export-project', { projectId }], () => api.getProject(projectId), {
    enabled: scope.type !== 'project',
  });

  const choose = (type: ExportScope['type']) => {
    if (type === scope.type) return;
    if (type === 'collection') onChange({ type });
    else if (type === 'manifests') onChange({ type, manifests: [] });
    else onChange(WHOLE_PROJECT);
  };

  return (
    <fieldset className="mb-4 min-w-0 border-0 p-0" disabled={disabled}>
      <legend className="mb-1 font-medium">What to export</legend>
      <div className="flex flex-wrap gap-x-4">
        {OPTIONS.map(option => (
          <label key={option.type} className="flex items-center gap-2 py-1">
            <input
              type="radio"
              name={`standard-export-scope-${projectId}`}
              checked={scope.type === option.type}
              onChange={() => choose(option.type)}
            />
            {option.label}
          </label>
        ))}
      </div>

      {scope.type === 'project' ? (
        <p className="mb-0 mt-1 text-[0.9em] text-[#595959]">Exports every collection and manifest in this project.</p>
      ) : null}
      {scope.type !== 'project' && status === 'loading' ? (
        <p className="text-[#555]">Loading project content…</p>
      ) : null}
      {scope.type !== 'project' && status === 'error' ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-red-800">
          <span>Could not load the project content.</span>
          <SmallButton type="button" onClick={() => refetch()}>
            Try again
          </SmallButton>
        </div>
      ) : null}

      {project && scope.type === 'collection' ? (
        <CollectionPicker
          parentCollectionId={project.collection_id}
          selected={scope.collection}
          disabled={disabled}
          onChange={collection => onChange({ type: 'collection', collection })}
        />
      ) : null}
      {project && scope.type === 'manifests' ? (
        <ManifestPicker
          parentCollectionId={project.collection_id}
          selected={scope.manifests}
          disabled={disabled}
          onChange={manifests => onChange({ type: 'manifests', manifests })}
        />
      ) : null}
    </fieldset>
  );
}
