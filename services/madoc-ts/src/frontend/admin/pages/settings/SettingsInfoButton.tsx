import { useTranslation } from 'react-i18next';
import React, { useId, useRef } from 'react';
import { CodeText } from './code-text';
import { InfoIcon } from '../../../shared/icons/InfoIcon';
import { getSettingsInfo } from './settings-info';
import type { SettingsBinding } from './settings-model';

interface SettingsInfoButtonProps {
  /** Field id, or `group:<id>` from `groupInfoKey`. */
  infoKey: string;
  label: string;
  /** Where the setting is stored. Added to the technical details automatically. */
  bindings?: SettingsBinding[];
}

const STORE_LABELS: Record<SettingsBinding['store'], string> = {
  details: 'Site details',
  system: 'Site configuration',
  project: 'Project configuration',
  locale: 'Language preferences',
};

/** Renders nothing unless information exists for the setting. */
export function SettingsInfoButton({ infoKey, label, bindings }: SettingsInfoButtonProps) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const info = getSettingsInfo(infoKey);

  if (!info) return null;

  const storedAs = (bindings || []).map(binding => `${t(STORE_LABELS[binding.store])}: ${binding.path}`);
  const caveats = info.technical?.caveats || [];
  const hasTechnical = !!info.technical?.description || caveats.length > 0 || storedAs.length > 0;

  return (
    <>
      <button
        type="button"
        aria-label={t('About {{label}}', { label })}
        aria-haspopup="dialog"
        className="inline-flex shrink-0 items-center rounded-full border-0 bg-transparent p-0.5 text-base text-slate-400 hover:text-slate-600 focus-visible:text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => dialog.current?.showModal()}
      >
        <InfoIcon aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded border-0 bg-white p-6 shadow-lg backdrop:bg-black/40"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="m-0 text-lg font-semibold">
            {label}
          </h2>
          <button type="button" className="text-sm underline" onClick={() => dialog.current?.close()}>
            {t('Close')}
          </button>
        </div>
        <p className="mt-0 text-sm leading-relaxed text-slate-800">{t(info.overview)}</p>
        {hasTechnical ? (
          <details className="group mt-5 border-t border-slate-200 pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-slate-900">{t('Technical details')}</summary>
            <div className="mt-3">
              {info.technical?.description ? (
                <p className="mt-0 text-sm leading-relaxed text-slate-700">
                  <CodeText>{t(info.technical.description)}</CodeText>
                </p>
              ) : null}
              {caveats.length ? (
                <div className="mb-3 rounded bg-amber-50 px-3 py-2 text-sm text-amber-950">
                  <div className="font-medium">{t('Worth knowing')}</div>
                  <ul className="m-0 mt-1 list-disc space-y-1 pl-5">
                    {caveats.map(caveat => (
                      <li key={t(caveat)}>
                        <CodeText>{t(caveat)}</CodeText>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {storedAs.length ? (
                <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="font-medium text-slate-900">{t('Stored as')}</dt>
                  <dd className="m-0 text-slate-700">
                    {storedAs.map(item => (
                      <div key={item}>
                        <CodeText>{item}</CodeText>
                      </div>
                    ))}
                  </dd>
                </dl>
              ) : null}
            </div>
          </details>
        ) : null}
      </dialog>
    </>
  );
}
