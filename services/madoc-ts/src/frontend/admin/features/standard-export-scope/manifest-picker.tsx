import React, { useState } from 'react';
import { usePaginatedQuery } from 'react-query';
import { LocaleString } from '../../../shared/components/LocaleString';
import { useApi } from '../../../shared/hooks/use-api';
import { SmallButton } from '../../../shared/navigation/Button';
import { MAX_SCOPED_MANIFESTS, ScopeItem } from './scope';

const PREVIEW_COUNT = 8;

export interface ManifestPickerProps {
  /** Collection that holds the project's manifests; listings are limited to it. */
  parentCollectionId: number;
  selected: ScopeItem[];
  disabled?: boolean;
  onChange: (selected: ScopeItem[]) => void;
}

/** Paginated, searchable manifest list limited to a single project. */
export function ManifestPicker({ parentCollectionId, selected, disabled, onChange }: ManifestPickerProps) {
  const api = useApi();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');

  const { resolvedData, status, isFetching } = usePaginatedQuery(
    ['standard-export-manifests', { parentCollectionId, page, query }],
    () => api.getManifests(page, { parent: parentCollectionId, query: query || undefined })
  );

  const manifests = resolvedData?.manifests || [];
  const totalPages = resolvedData?.pagination.totalPages || 1;
  const currentPage = resolvedData?.pagination.page || page;
  const selectedIds = new Set(selected.map(item => item.id));
  const atLimit = selected.length >= MAX_SCOPED_MANIFESTS;

  const toggle = (item: ScopeItem, checked: boolean) => {
    onChange(checked ? [...selected, item] : selected.filter(s => s.id !== item.id));
  };

  return (
    <div className="mb-4">
      <form
        role="search"
        className="mb-2 flex flex-wrap items-center gap-2"
        onSubmit={e => {
          e.preventDefault();
          setPage(1);
          setQuery(searchInput.trim());
        }}
      >
        <label className="flex items-center gap-2">
          <span>Search manifests</span>
          <input
            type="search"
            className="rounded-[3px] border border-[#cdcdcd] px-2 py-1"
            value={searchInput}
            disabled={disabled}
            onChange={e => setSearchInput(e.currentTarget.value)}
          />
        </label>
        <SmallButton type="submit" disabled={disabled}>
          Search
        </SmallButton>
      </form>

      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled} aria-busy={isFetching}>
        <legend className="mb-1 font-medium">Manifests in this project</legend>
        {status === 'error' ? (
          <p role="alert">Could not load manifests.</p>
        ) : manifests.length === 0 && status !== 'loading' ? (
          <p className="text-[#666]">No manifests found.</p>
        ) : (
          <ul className="m-0 max-h-64 list-none overflow-y-auto p-0">
            {manifests.map(manifest => {
              const checked = selectedIds.has(manifest.id);
              return (
                <li key={manifest.id}>
                  <label className="flex items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && atLimit}
                      onChange={e => toggle({ id: manifest.id, label: manifest.label }, e.currentTarget.checked)}
                    />
                    <span>
                      <LocaleString>{manifest.label}</LocaleString>
                      <span className="text-[0.85em] text-[#666]">
                        {' '}
                        (#{manifest.id}
                        {typeof manifest.canvasCount === 'number' ? `, ${manifest.canvasCount} canvases` : ''})
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <div className="mt-2 flex items-center gap-2">
        <SmallButton type="button" disabled={disabled || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
          Previous
        </SmallButton>
        <span aria-live="polite">
          Page {currentPage} of {totalPages}
        </span>
        <SmallButton
          type="button"
          disabled={disabled || currentPage >= totalPages}
          onClick={() => setPage(currentPage + 1)}
        >
          Next
        </SmallButton>
      </div>

      <div className="mt-3" aria-live="polite">
        <p className="m-0">
          {selected.length} of {MAX_SCOPED_MANIFESTS} manifests selected
          {atLimit ? ' (limit reached)' : ''}.
          {selected.length ? (
            <>
              {' '}
              <SmallButton type="button" disabled={disabled} onClick={() => onChange([])}>
                Clear selection
              </SmallButton>
            </>
          ) : null}
        </p>
        {selected.length ? (
          <ul className="m-0 mt-1 list-none p-0 text-[0.9em] text-[#555]">
            {selected.slice(0, PREVIEW_COUNT).map(item => (
              <li key={item.id}>
                <LocaleString>{item.label}</LocaleString> (#{item.id})
              </li>
            ))}
            {selected.length > PREVIEW_COUNT ? <li>and {selected.length - PREVIEW_COUNT} more</li> : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
