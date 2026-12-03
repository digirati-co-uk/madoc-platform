import React, { forwardRef, useId, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'react-query';
import { ProjectConfigurationNEW } from '../../../../types/schemas/project-configuration';
import { useApi } from '../../../shared/hooks/use-api';
import { useSite } from '../../../shared/hooks/use-site';

const reviewerRoles = ['trusted-user', 'reviewer', 'admin'];
export type ReviewerPoolConfig = Pick<ProjectConfigurationNEW, 'reviewerPool' | 'manuallyAssignedReviewer'>;

export interface ReviewerPoolPickerRef {
  getData(): ReviewerPoolConfig;
}

interface ReviewerPoolPickerProps {
  config: ReviewerPoolConfig;
  disabled?: boolean;
}

function ReviewerName({ id }: { id: number }) {
  const api = useApi();
  const { id: siteId } = useSite();
  const { t } = useTranslation();
  const { data, isLoading } = useQuery(['reviewer-name', siteId, id], () => api.getUser(id), { retry: false });
  return <>{data?.user?.name || (isLoading ? t('Loading reviewer…') : t('Unknown reviewer #{{id}}', { id }))}</>;
}

export const ReviewerPoolPicker = forwardRef<ReviewerPoolPickerRef, ReviewerPoolPickerProps>(
  function ReviewerPoolPicker({ config, disabled }, ref) {
    const [selection, setSelection] = useState<number[]>();
    useImperativeHandle(
      ref,
      () => ({
        getData: () => (selection && !disabled ? { reviewerPool: selection, manuallyAssignedReviewer: null } : config),
      }),
      [selection, config, disabled]
    );

    return (
      <ReviewerPoolControl
        config={selection ? { reviewerPool: selection } : config}
        onChange={setSelection}
        disabled={disabled}
      />
    );
  }
);

interface ReviewerPoolControlProps extends ReviewerPoolPickerProps {
  onChange: (selection: number[]) => void;
  labelAddon?: React.ReactNode;
}

export function ReviewerPoolControl({ config, onChange, disabled, labelAddon }: ReviewerPoolControlProps) {
  const api = useApi();
  const { id: siteId } = useSite();
  const { t } = useTranslation();
  const searchId = useId();
  const legacy = Number(config.manuallyAssignedReviewer);
  const selected = config.reviewerPool?.length
    ? config.reviewerPool
    : Number.isSafeInteger(legacy) && legacy > 0
      ? [legacy]
      : [];
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const { data, isLoading, isError, refetch } = useQuery(
    ['project-reviewer-search', siteId, search],
    () => api.userAutocomplete(search, reviewerRoles),
    { retry: false, enabled: !disabled }
  );

  function toggle(id: number) {
    onChange(selected.includes(id) ? selected.filter(user => user !== id) : [...selected, id]);
  }

  return (
    <fieldset disabled={disabled} className="mb-6 min-w-0 rounded-md border border-slate-300 p-4">
      <legend className="px-1 font-medium">
        <span className="inline-flex items-center gap-1.5">
          {t('Reviewer pool')}
          {labelAddon}
        </span>
      </legend>
      <p className="mb-3 text-sm text-slate-700">
        {t('Choose reviewers for automatic assignment. With an empty pool, the standard reviewer rules apply.')}
      </p>
      {selected.length ? (
        <ul className="mb-4 divide-y divide-slate-200" aria-label={t('Selected reviewers')}>
          {selected.map(id => (
            <li key={id} className="flex min-h-9 items-center gap-2 py-1">
              <span className="min-w-0 flex-1 break-words">
                <ReviewerName id={id} />
              </span>
              <button
                type="button"
                className="rounded border border-slate-300 px-2 py-1 text-sm"
                onClick={() => toggle(id)}
              >
                {t('Remove')}{' '}
                <span className="sr-only">
                  <ReviewerName id={id} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div role="search" aria-labelledby={`${searchId}-label`}>
        <label id={`${searchId}-label`} htmlFor={searchId} className="block text-sm font-medium">
          {t('Search reviewers by name or email')}
        </label>
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            id={searchId}
            type="search"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                setSearch(input.trim());
              }
            }}
            className="min-w-0 flex-1 rounded border border-slate-400 px-2 py-1"
          />
          <button
            type="button"
            className="rounded border border-slate-400 px-3 py-1"
            onClick={() => setSearch(input.trim())}
          >
            {t('Search')}
          </button>
        </div>
      </div>
      {isError ? (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {t('Unable to fetch users')}{' '}
          <button type="button" className="underline" onClick={() => void refetch()}>
            {t('Try again')}
          </button>
        </p>
      ) : null}
      <div className="mt-2" aria-busy={isLoading}>
        <p role="status" className="text-sm text-slate-700">
          {isLoading ? t('Loading…') : data?.users.length === 0 ? t('No matching reviewers') : null}
        </p>
        <ul className="max-h-48 overflow-y-auto">
          {data?.users.map(user => (
            <li key={user.id}>
              <label className="flex min-h-9 cursor-pointer items-center gap-2 px-1">
                <input type="checkbox" checked={selected.includes(user.id)} onChange={() => toggle(user.id)} />
                <span className="break-words">{user.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </fieldset>
  );
}
