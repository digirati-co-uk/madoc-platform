import React, { useState } from 'react';
import { usePaginatedQuery } from 'react-query';
import { LocaleString } from '../../../shared/components/LocaleString';
import { useApi } from '../../../shared/hooks/use-api';
import { SmallButton } from '../../../shared/navigation/Button';
import { ScopeItem } from './scope';

export interface CollectionPickerProps {
  /** Collection that holds the project's content; listings are limited to it. */
  parentCollectionId: number;
  selected?: ScopeItem;
  disabled?: boolean;
  onChange: (selected: ScopeItem) => void;
}

/** Paginated list of collections inside a single project, choose one. */
export function CollectionPicker({ parentCollectionId, selected, disabled, onChange }: CollectionPickerProps) {
  const api = useApi();
  const [page, setPage] = useState(1);

  const { resolvedData, status, isFetching } = usePaginatedQuery(
    ['standard-export-collections', { parentCollectionId, page }],
    () => api.getCollections(page, parentCollectionId)
  );

  const collections = resolvedData?.collections || [];
  const totalPages = resolvedData?.pagination.totalPages || 1;
  const currentPage = resolvedData?.pagination.page || page;

  return (
    <div className="mb-4">
      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled} aria-busy={isFetching}>
        <legend className="mb-1 font-medium">Collections in this project</legend>
        {status === 'error' ? (
          <p role="alert">Could not load collections.</p>
        ) : collections.length === 0 && status !== 'loading' ? (
          <p className="text-[#666]">This project has no collections.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {collections.map(collection => (
              <li key={collection.id}>
                <label className="flex items-center gap-2 py-1">
                  <input
                    type="radio"
                    name="standard-export-collection"
                    checked={selected?.id === collection.id}
                    onChange={() => onChange({ id: collection.id, label: collection.label })}
                  />
                  <span>
                    <LocaleString>{collection.label}</LocaleString>
                    <span className="text-[0.85em] text-[#666]">
                      {' '}
                      (#{collection.id}
                      {typeof collection.itemCount === 'number' ? `, ${collection.itemCount} items` : ''})
                    </span>
                  </span>
                </label>
              </li>
            ))}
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
      {selected ? (
        <p className="mb-0 mt-2" aria-live="polite">
          Selected: <LocaleString>{selected.label}</LocaleString> (#{selected.id})
        </p>
      ) : null}
    </div>
  );
}
