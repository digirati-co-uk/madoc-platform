import { useTranslation } from 'react-i18next';
import React, { useId, useMemo, useState } from 'react';
import * as locale from 'locale-codes';
import { resolveDisplayLocale } from '../../../../middleware/i18n/resolve-display-locale';
import { useDefaultLocale } from '../../../shared/hooks/use-site';

export interface LanguageOption {
  code: string;
  label: string;
}

export interface LanguageValue {
  display: string[];
  content: string[];
}

interface LanguageListProps {
  title: string;
  description: string;
  selected: string[];
  options: LanguageOption[];
  onChange: (selected: string[]) => void;
  defaultCode?: string;
  allowEmpty?: boolean;
  /** Accept codes that are not in the list, such as regional variants. */
  allowCustom?: boolean;
  titleAddon?: React.ReactNode;
}

const CODE_PATTERN = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const MAX_SUGGESTIONS = 8;
/** Short lists are offered straight away. Long ones wait for the user to type. */
const SHOW_ALL_BELOW = 13;

let contentLanguageCache: LanguageOption[] | undefined;
function allContentLanguages(): LanguageOption[] {
  if (!contentLanguageCache) {
    const seen = new Set<string>();
    contentLanguageCache = locale.all
      .filter(item => !item.location && item.tag && !seen.has(item.tag) && !!seen.add(item.tag))
      .map(item => ({ code: item.tag, label: item.name }));
  }
  return contentLanguageCache;
}

let nameCache: Map<string, string> | undefined;
/** The full name for a language code, e.g. "cy" is "Welsh". Undefined when the code is not a known language. */
function languageName(code: string): string | undefined {
  if (!nameCache) nameCache = new Map(allContentLanguages().map(option => [option.code.toLowerCase(), option.label]));
  return nameCache.get(code.toLowerCase());
}

function LanguageList({
  title,
  description,
  selected,
  options,
  onChange,
  defaultCode,
  allowEmpty,
  allowCustom,
  titleAddon,
}: LanguageListProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const inputId = useId();
  const labelFor = (code: string) => options.find(option => option.code === code)?.label || languageName(code) || code;
  const canRemove = allowEmpty || selected.length > 1;

  const suggestions = useMemo(() => {
    const term = query.trim().toLowerCase();
    const available = options.filter(option => !selected.includes(option.code));
    if (!term) return available.length < SHOW_ALL_BELOW ? available.slice(0, MAX_SUGGESTIONS) : [];
    const matches = available.filter(
      option => option.label.toLowerCase().includes(term) || option.code.toLowerCase().includes(term)
    );
    const custom =
      allowCustom &&
      CODE_PATTERN.test(term) &&
      ![...options, ...selected.map(code => ({ code }))].some(o => o.code === term)
        ? [{ code: term, label: t('Use the code “{{code}}”', { code: term }) }]
        : [];
    return [...matches.slice(0, MAX_SUGGESTIONS), ...custom];
  }, [query, options, selected, allowCustom, t]);

  const add = (code: string) => {
    if (selected.includes(code)) return;
    onChange([...selected, code]);
    setQuery('');
  };

  return (
    <section aria-labelledby={`${inputId}-title`}>
      <div className="flex items-baseline gap-2">
        <h3 id={`${inputId}-title`} className="m-0 flex items-center gap-1.5 text-sm font-medium text-slate-900">
          {title}
          {titleAddon}
        </h3>
        <span className="text-xs text-slate-500" aria-live="polite">
          {t('{{count}} selected', { count: selected.length })}
        </span>
      </div>
      <p className="mb-2 mt-0.5 text-sm text-slate-600">{description}</p>

      <div className="max-w-md rounded border border-slate-200 bg-white">
        {selected.length ? (
          <ul className="m-0 list-none divide-y divide-slate-100 p-0">
            {selected.map(code => (
              <li key={code} className="m-0 flex items-center gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-slate-900">{labelFor(code)}</span>
                {code === defaultCode ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t('Default')}</span>
                ) : null}
                <code className="font-mono text-xs text-slate-500">{code}</code>
                <button
                  type="button"
                  aria-label={t('Remove {{language}}', { language: labelFor(code) })}
                  disabled={!canRemove}
                  title={!canRemove ? t('At least one language is needed') : undefined}
                  className="border-0 bg-transparent px-1 text-base leading-none text-slate-400 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-400"
                  onClick={() => onChange(selected.filter(item => item !== code))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 px-3 py-3 text-sm text-slate-500">
            {allowEmpty && defaultCode
              ? t('The interface uses {{language}} by default.', { language: labelFor(defaultCode) })
              : t('No languages selected.')}
          </p>
        )}

        <div className="border-t border-slate-200 bg-slate-50 p-2">
          <label htmlFor={inputId} className="sr-only">
            {t('Add to {{list}}', { list: title })}
          </label>
          <input
            id={inputId}
            type="search"
            autoComplete="off"
            placeholder={t('Add a language…')}
            className="w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
            value={query}
            onChange={event => setQuery(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                if (suggestions[0]) add(suggestions[0].code);
              } else if (event.key === 'Escape') {
                setQuery('');
              }
            }}
          />
          {suggestions.length ? (
            <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0">
              {suggestions.map(option => (
                <li key={option.code} className="m-0 p-0">
                  <button
                    type="button"
                    className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-800 hover:border-slate-500 hover:bg-slate-100"
                    onClick={() => add(option.code)}
                  >
                    + {option.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : query.trim() ? (
            <p className="m-0 mt-2 text-xs text-slate-500">
              {t('No languages match “{{query}}”.', { query: query.trim() })}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

interface LanguagesControlProps {
  value: LanguageValue;
  onChange: (value: LanguageValue) => void;
  languageOptions: LanguageOption[];
  labelAddon?: React.ReactNode;
}

/** Interface and content languages share one design: a list of what is on, and a quick way to add more. */
export function LanguagesControl({ value, onChange, languageOptions, labelAddon }: LanguagesControlProps) {
  const { t } = useTranslation();
  const defaultLocale = useDefaultLocale();
  const contentOptions = useMemo(allContentLanguages, []);
  // The site only knows interface languages by code, so give them the same full names as the content languages.
  const interfaceOptions = useMemo(
    () => languageOptions.map(option => ({ code: option.code, label: languageName(option.code) || option.label })),
    [languageOptions]
  );

  return (
    <div className="space-y-6">
      <LanguageList
        title={t('Interface languages')}
        description={t('Languages used by the site interface. Translate the wording under Edit translations.')}
        selected={value.display}
        options={interfaceOptions}
        defaultCode={resolveDisplayLocale({ defaultLanguage: defaultLocale, displayLanguages: value.display })}
        allowEmpty
        titleAddon={labelAddon}
        onChange={display => onChange({ ...value, display })}
      />
      <LanguageList
        title={t('Content languages')}
        description={t('Languages that titles, metadata and other content can be written in.')}
        selected={value.content}
        options={contentOptions}
        defaultCode={defaultLocale}
        allowCustom
        onChange={content => onChange({ ...value, content })}
      />
    </div>
  );
}
