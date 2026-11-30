import React, { useState } from 'react';
import { usePaginatedQuery } from 'react-query';
import { LocaleString } from '../../../shared/components/LocaleString';
import { useApi } from '../../../shared/hooks/use-api';
import { SmallButton } from '../../../shared/navigation/Button';
import { MAX_SCOPED_MANIFESTS, ScopeItem } from './scope';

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

  const { resolvedData, status, isFetching, refetch } = usePaginatedQuery(
    ['standard-export-manifests', { parentCollectionId, page, query }],
    () => api.getManifests(page, { parent: parentCollectionId, query: query || undefined })
  );

  const manifests = resolvedData?.manifests || [];
  const totalPages = resolvedData?.pagination.totalPages || 1;
  const currentPage = resolvedData?.pagination.page || page;
  const selectedIds = new Set(selected.map(item => item.id));
  const atLimit = selected.length >= MAX_SCOPED_MANIFESTS;
  const unselectedOnPage = manifests.filter(manifest => !selectedIds.has(manifest.id));
  const room = MAX_SCOPED_MANIFESTS - selected.length;

  const toggle = (item: ScopeItem, checked: boolean) => {
    onChange(checked ? [...selected, item] : selected.filter(s => s.id !== item.id));
  };

  const selectPage = () => {
    onChange([
      ...selected,
      ...unselectedOnPage.slice(0, Math.max(0, room)).map(manifest => ({ id: manifest.id, label: manifest.label })),
    ]);
  };

  const search = (value: string) => {
    setPage(1);
    setQuery(value);
  };

  return (
    <div className="mb-4">
      <form
        role="search"
        className="mb-2 flex flex-wrap items-center gap-2"
        onSubmit={e => {
          e.preventDefault();
          search(searchInput.trim());
        }}
      >
        <label className="flex items-center gap-2">
          <span>Search manifests</span>
          <input
            type="search"
            className="rounded-[3px] border border-[#8a8a8a] px-2 py-1"
            value={searchInput}
            disabled={disabled}
            onChange={e => setSearchInput(e.currentTarget.value)}
          />
        </label>
        <SmallButton type="submit" disabled={disabled}>
          Search
        </SmallButton>
        {query ? (
          <SmallButton
            type="button"
            disabled={disabled}
            onClick={() => {
              setSearchInput('');
              search('');
            }}
          >
            Clear search
          </SmallButton>
        ) : null}
      </form>

      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled} aria-busy={isFetching}>
        <legend className="mb-1 font-medium">
          {query ? `Manifests matching “${query}”` : 'Manifests in this project'}
        </legend>
        {status === 'error' ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-red-800">
            <span>Could not load manifests.</span>
            <SmallButton type="button" onClick={() => refetch()}>
              Try again
            </SmallButton>
          </div>
        ) : status === 'loading' ? (
          <p className="text-[#555]">Loading manifests…</p>
        ) : manifests.length === 0 ? (
          <p className="text-[#555]">{query ? 'No manifests match this search.' : 'This project has no manifests.'}</p>
        ) : (
          <>
            <div className="mb-1">
              <SmallButton
                type="button"
                disabled={disabled || unselectedOnPage.length === 0 || room <= 0}
                onClick={selectPage}
              >
                Select all on this page
              </SmallButton>
            </div>
            <ul className="m-0 max-h-64 list-none overflow-y-auto p-0">
              {manifests.map(manifest => {
                const checked = selectedIds.has(manifest.id);
                return (
                  <li key={manifest.id}>
                    <label className="flex items-start gap-2 py-1">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        disabled={!checked && atLimit}
                        onChange={e => toggle({ id: manifest.id, label: manifest.label }, e.currentTarget.checked)}
                      />
                      <span className="min-w-0 break-words">
                        <LocaleString>{manifest.label}</LocaleString>
                        <span className="text-[0.85em] text-[#595959]">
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
          </>
        )}
      </fieldset>

      {totalPages > 1 ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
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
      ) : null}

      <div className="mt-3">
        <p className="m-0" aria-live="polite">
          {selected.length} of {MAX_SCOPED_MANIFESTS} manifests selected
          {atLimit ? ' (limit reached)' : ''}.{' '}
          {selected.length ? (
            <SmallButton type="button" disabled={disabled} onClick={() => onChange([])}>
              Clear selection
            </SmallButton>
          ) : null}
        </p>
        {selected.length ? (
          <ul className="m-0 mt-1 max-h-40 list-none overflow-y-auto p-0 text-[0.9em] text-[#444]">
            {selected.map(item => (
              <li key={item.id} className="flex items-center justify-between gap-2 py-0.5">
                <span className="min-w-0 break-words">
                  <LocaleString>{item.label}</LocaleString> (#{item.id})
                </span>
                <button
                  type="button"
                  className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[0.9em] text-[#1a4dbf] underline disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={disabled}
                  onClick={() => toggle(item, false)}
                >
                  Remove<span className="sr-only"> manifest {item.id}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
