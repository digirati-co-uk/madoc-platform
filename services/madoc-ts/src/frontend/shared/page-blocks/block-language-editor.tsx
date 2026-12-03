import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SiteBlock } from '../../../types/schemas/site-page';
import { ModalButton } from '../components/Modal';
import { useApi } from '../hooks/use-api';
import { useDefaultLocale, useDetailedSupportLocales } from '../hooks/use-site';
import { Button } from '../navigation/Button';

export function LanguageEditorModal({
  block,
  onUpdateBlock,
  close,
}: {
  block: SiteBlock;
  onUpdateBlock?: (id: number) => void;
  close: () => void;
}) {
  const { i18n } = useTranslation();
  const api = useApi();
  const supported = useDetailedSupportLocales();
  const defaultLocale = useDefaultLocale();
  const activeLocale = i18n.language || defaultLocale;
  const savedLanguage = block.i18n?.languages[0];
  const displayOptions = supported.length ? supported : [{ code: activeLocale, label: activeLocale }];
  const languages =
    savedLanguage && !displayOptions.some(option => option.code === savedLanguage)
      ? [...displayOptions, { code: savedLanguage, label: savedLanguage }]
      : displayOptions;
  const [enabled, setEnabled] = useState(!!block.i18n);
  const [language, setLanguage] = useState(
    savedLanguage || displayOptions.find(option => option.code === activeLocale)?.code || displayOptions[0].code
  );
  const [fallback, setFallback] = useState(block.i18n?.fallback || false);
  const [sortKey, setSortKey] = useState(block.i18n?.sortKey || `${block.type}-${block.id}`);
  const fieldId = useId();

  const saveChanges = async (): Promise<void> => {
    const i18nRequest = enabled
      ? {
          languages: [language],
          fallback,
          sortKey,
        }
      : undefined;
    const newBlock = { ...block, i18n: i18nRequest };

    const savedBlock = await api.pageBlocks.updateBlock(block.id, newBlock);
    if (onUpdateBlock) {
      onUpdateBlock(savedBlock.id);
    }
    close();
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.currentTarget.checked)} />
        Enable language customisations
      </label>

      {enabled ? (
        <>
          <label className="block text-sm font-semibold">
            Language sort key
            <input
              className="mt-1 block w-full rounded border border-slate-300 px-2 py-1.5 font-normal"
              type="text"
              value={sortKey}
              onChange={e => setSortKey(e.currentTarget.value)}
            />
          </label>

          <fieldset className="m-0 space-y-1 border-0 p-0">
            <legend className="mb-1 text-sm font-semibold">Language</legend>
            {languages.map(({ code, label }) => (
              <label key={code} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`${fieldId}-language`}
                  value={code}
                  checked={language === code}
                  onChange={() => setLanguage(code)}
                />
                {label === code ? code : `${label} (${code})`}
              </label>
            ))}
          </fieldset>

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={fallback} onChange={e => setFallback(e.currentTarget.checked)} />
            Use as fallback
          </label>
        </>
      ) : null}

      <Button $primary onClick={saveChanges}>
        Save changes
      </Button>
    </div>
  );
}

export function BlockLanguageEditor({
  block,
  onUpdateBlock,
}: {
  block: SiteBlock;
  onUpdateBlock?: (id: number) => void;
}) {
  return (
    <ModalButton
      button
      title="Language options"
      className="mr-3 cursor-pointer rounded-sm border-0 bg-[#ecf0ff] p-[5px] text-xs text-[#437bdd]"
      render={opts => <LanguageEditorModal block={block} onUpdateBlock={onUpdateBlock} {...opts} />}
    >
      {block.i18n?.languages.join(',') || 'set language'}
    </ModalButton>
  );
}
