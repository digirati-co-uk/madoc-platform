import React, { forwardRef, useId, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'react-query';
import { ProjectConfigurationNEW } from '../../../../types/schemas/project-configuration';
import { useApi } from '../../../shared/hooks/use-api';

const reviewerRoles = ['trusted-user', 'reviewer', 'admin'];
type PoolConfig = Pick<ProjectConfigurationNEW, 'reviewerPool' | 'manuallyAssignedReviewer'>;

export interface ReviewerPoolPickerRef {
  getData(): PoolConfig;
}

interface ReviewerPoolPickerProps {
  config: PoolConfig;
  disabled?: boolean;
}

function ReviewerName({ id }: { id: number }) {
  const api = useApi();
  const { t } = useTranslation();
  const { data, isLoading } = useQuery(['reviewer-name', id], () => api.getUser(id), { retry: false });
  return <>{data?.user?.name || (isLoading ? t('Loading reviewer…') : t('Unknown reviewer #{{id}}', { id }))}</>;
}

export const ReviewerPoolPicker = forwardRef<ReviewerPoolPickerRef, ReviewerPoolPickerProps>(
  function ReviewerPoolPicker({ config, disabled }, ref) {
    const api = useApi();
    const { t } = useTranslation();
    const searchId = useId();
    const [selected, setSelected] = useState<number[]>(() => {
      if (config.reviewerPool?.length) return config.reviewerPool;
      const legacy = Number(config.manuallyAssignedReviewer);
      return Number.isSafeInteger(legacy) && legacy > 0 ? [legacy] : [];
    });
    const [changed, setChanged] = useState(false);
    const [input, setInput] = useState('');
    const [search, setSearch] = useState('');
    const { data, isLoading, isError, refetch } = useQuery(
      ['project-reviewer-search', search],
      () => api.userAutocomplete(search, reviewerRoles),
      { retry: false, enabled: !disabled }
    );

    useImperativeHandle(
      ref,
      () => ({
        getData: () => (changed && !disabled ? { reviewerPool: selected, manuallyAssignedReviewer: null } : config),
      }),
      [changed, config, disabled, selected]
    );

    function toggle(id: number) {
      setChanged(true);
      setSelected(current => (current.includes(id) ? current.filter(user => user !== id) : [...current, id]));
    }

    return (
      <fieldset disabled={disabled} className="mb-6 min-w-0 rounded-md border border-slate-300 p-4">
        <legend className="px-1 font-semibold">{t('Project reviewer pool')}</legend>
        <p className="mb-3 text-sm text-slate-700">
          {t(
            'Choose reviewers for automatic assignment in this project. With an empty pool, the standard reviewer rules apply.'
          )}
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
        <form
          role="search"
          onSubmit={event => {
            event.preventDefault();
            setSearch(input.trim());
          }}
        >
          <label htmlFor={searchId} className="block text-sm font-medium">
            {t('Search reviewers by name or email')}
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            <input
              id={searchId}
              type="search"
              value={input}
              onChange={e => setInput(e.target.value)}
              className="min-w-0 flex-1 rounded border border-slate-400 px-2 py-1"
            />
            <button type="submit" className="rounded border border-slate-400 px-3 py-1">
              {t('Search')}
            </button>
          </div>
        </form>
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
);
