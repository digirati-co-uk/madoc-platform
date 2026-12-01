import React, { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from 'react-query';
import { useApi } from '../../../shared/hooks/use-api';

type SubmitManifestForReviewProps = {
  projectId: string | number;
  manifestId: number;
  claimId: string;
  submittedPages?: number;
  onSubmitted: () => void;
};

export function SubmitManifestForReview({
  projectId,
  manifestId,
  claimId,
  submittedPages,
  onSubmitted,
}: SubmitManifestForReviewProps) {
  const { t } = useTranslation();
  const api = useApi();
  const dialog = useRef<HTMLDialogElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [submit, { isLoading, isError, isSuccess, reset }] = useMutation(
    () => api.submitManifestClaim(projectId, manifestId, claimId),
    {
      onSuccess: () => {
        dialog.current?.close();
        onSubmitted();
      },
    }
  );

  if (isSuccess) {
    return <p role="status">{t('Manifest submitted for review')}</p>;
  }

  return (
    <div className="my-3 text-sm">
      <button
        type="button"
        className="min-h-11 rounded border border-gray-400 px-3 py-2 font-medium hover:bg-gray-100"
        onClick={() => {
          reset();
          dialog.current?.showModal();
          continueButton.current?.focus();
        }}
      >
        {t('Submit manifest for review')}
      </button>
      <dialog
        ref={dialog}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-gray-200 bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/50"
        onCancel={event => {
          if (isLoading) event.preventDefault();
        }}
      >
        <h2 id={titleId} className="mb-3 text-xl font-semibold">
          {t('Submit this manifest for review?')}
        </h2>
        <div id={descriptionId} className="space-y-2">
          {submittedPages !== undefined ? (
            <p>{t('Pages submitted or marked unusable: {{count}}', { count: submittedPages, nsSeparator: false })}</p>
          ) : null}
          <p>
            {t(
              'Only submitted pages will go to review. If you have unsubmitted work, choose Continue working to finish it first.'
            )}
          </p>
        </div>
        {isError ? (
          <p role="alert" className="mt-3 text-red-800">
            {t('We could not submit this manifest. Try again or continue working.')}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            ref={continueButton}
            type="button"
            className="min-h-11 rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            disabled={isLoading}
            onClick={() => dialog.current?.close()}
          >
            {t('Continue working')}
          </button>
          <button
            type="button"
            className="min-h-11 rounded border border-gray-400 px-3 py-2 font-medium hover:bg-gray-100 disabled:opacity-50"
            disabled={isLoading}
            aria-busy={isLoading}
            onClick={() => void submit()}
          >
            {isLoading ? t('Submitting…') : t('Submit manifest')}
          </button>
        </div>
      </dialog>
    </div>
  );
}
