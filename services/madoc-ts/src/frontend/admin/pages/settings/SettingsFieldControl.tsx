import { ReviewerPoolControl, type ReviewerPoolConfig } from '../../features/reviewer-picker/ReviewerPoolPicker';
import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { LanguagesControl, LanguageValue } from './LanguagesControl';
import type { SettingsField } from './settings-model';
import { SettingsButton as Button } from './SettingsButton';

interface SettingsFieldControlProps {
  field: SettingsField;
  value: unknown;
  onChange: (value: unknown) => void;
  languageOptions: Array<{ code: string; label: string }>;
  disabled?: boolean;
  /** Rendered immediately to the right of the label, e.g. the info icon. */
  labelAddon?: React.ReactNode;
}

const inputClass =
  'w-full max-w-md rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500';

function Help({ id, children }: { id: string; children?: string }) {
  return children ? (
    <p id={id} className="mt-1 max-w-xl text-sm text-slate-600">
      {children}
    </p>
  ) : null;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** A colour picker with a hex field beside it, for pasting a brand colour. */
function ColorControl({
  id,
  value,
  disabled,
  describedBy,
  onChange,
}: {
  id: string;
  value: string;
  disabled?: boolean;
  describedBy?: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  const commit = (next: string) => {
    const normalised = next.startsWith('#') || !next ? next : `#${next}`;
    if (!normalised || HEX_COLOR.test(normalised)) onChange(normalised);
    else setText(value);
  };

  return (
    <div className="mt-1 flex items-center gap-2">
      <input
        id={id}
        type="color"
        className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1 disabled:cursor-not-allowed"
        aria-describedby={describedBy}
        disabled={disabled}
        value={HEX_COLOR.test(value) ? value : '#f9f9f9'}
        onChange={event => onChange(event.currentTarget.value)}
      />
      <input
        type="text"
        aria-label={t('Hex colour')}
        placeholder="#4265e9"
        spellCheck={false}
        maxLength={7}
        disabled={disabled}
        className="w-28 rounded border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 disabled:bg-slate-100"
        value={text}
        onChange={event => {
          const next = event.currentTarget.value;
          setText(next);
          if (HEX_COLOR.test(next)) onChange(next);
        }}
        onBlur={event => commit(event.currentTarget.value.trim())}
      />
      {value && !disabled ? (
        <Button
          variant="link"
          type="button"

          onClick={() => onChange('')}
        >
          {t('Clear')}
        </Button>
      ) : null}
    </div>
  );
}

function LabelRow({
  htmlFor,
  children,
  addon,
}: {
  htmlFor: string;
  children: React.ReactNode;
  addon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-slate-900">
        {children}
      </label>
      {addon}
    </div>
  );
}

export function SettingsFieldControl({
  field,
  value,
  onChange,
  languageOptions,
  disabled,
  labelAddon,
}: SettingsFieldControlProps) {
  const { t } = useTranslation();
  const inputId = `setting-${field.id}`;
  const helpId = `${inputId}-help`;
  const describedBy = field.help ? helpId : undefined;

  switch (field.kind) {
    case 'toggle':
      return (
        <div>
          <div className="flex items-start gap-3">
            <input
              id={inputId}
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              aria-describedby={describedBy}
              checked={!!value}
              disabled={disabled}
              onChange={e => onChange(e.currentTarget.checked)}
            />
            <div className="flex items-start gap-1.5">
              <label htmlFor={inputId} className="text-sm text-slate-900">
                {t(field.label)}
              </label>
              {labelAddon}
            </div>
          </div>
          <div className="pl-7">
            <Help id={helpId}>{field.help ? t(field.help) : undefined}</Help>
          </div>
        </div>
      );
    case 'select':
      return (
        <div>
          <LabelRow htmlFor={inputId} addon={labelAddon}>
            {t(field.label)}
          </LabelRow>
          <select
            id={inputId}
            className={`${inputClass} mt-1`}
            aria-describedby={describedBy}
            value={String(value ?? '')}
            disabled={disabled}
            onChange={e => onChange(e.currentTarget.value)}
          >
            {field.options.map(option => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </select>
          <Help id={helpId}>{field.help ? t(field.help) : undefined}</Help>
        </div>
      );
    case 'choice':
      return (
        <fieldset aria-describedby={describedBy}>
          <legend className="text-sm font-medium text-slate-900">
            <span className="inline-flex items-center gap-1.5">
              {t(field.label)}
              {labelAddon}
            </span>
          </legend>
          <Help id={helpId}>{field.help ? t(field.help) : undefined}</Help>
          <div className="mt-2 space-y-2">
            {field.options.map(option => (
              <label key={option.value} className="flex items-center gap-3 text-sm text-slate-900">
                <input
                  type="radio"
                  name={inputId}
                  checked={value === option.value}
                  disabled={disabled}
                  onChange={() => onChange(option.value)}
                />
                {t(option.label)}
              </label>
            ))}
          </div>
        </fieldset>
      );
    case 'color':
      return (
        <div>
          <LabelRow htmlFor={inputId} addon={labelAddon}>
            {t(field.label)}
          </LabelRow>
          <ColorControl
            id={inputId}
            value={String(value ?? '')}
            disabled={disabled}
            describedBy={describedBy}
            onChange={onChange}
          />
          <Help id={helpId}>{field.help ? t(field.help) : undefined}</Help>
        </div>
      );
    case 'textarea':
      return (
        <div>
          <LabelRow htmlFor={inputId} addon={labelAddon}>
            {t(field.label)}
          </LabelRow>
          <textarea
            id={inputId}
            rows={field.monospace ? 6 : 3}
            disabled={disabled}
            className={`${inputClass} mt-1 ${field.monospace ? 'max-w-none font-mono text-xs leading-relaxed' : ''}`}
            aria-describedby={describedBy}
            value={String(value ?? '')}
            onChange={e => onChange(e.currentTarget.value)}
          />
          <Help id={helpId}>{field.help ? t(field.help) : undefined}</Help>
        </div>
      );
    case 'reviewer-pool':
      return (
        <ReviewerPoolControl
          config={value as ReviewerPoolConfig}
          onChange={reviewerPool => onChange({ reviewerPool, manuallyAssignedReviewer: null })}
          disabled={disabled}
          labelAddon={labelAddon}
        />
      );
    case 'languages':
      return (
        <LanguagesControl
          value={value as LanguageValue}
          onChange={onChange}
          languageOptions={languageOptions}
          labelAddon={labelAddon}
        />
      );
    default:
      return (
        <div>
          <LabelRow htmlFor={inputId} addon={labelAddon}>
            {t(field.label)}
          </LabelRow>
          <input
            id={inputId}
            type={field.kind === 'number' ? 'number' : 'text'}
            min={field.kind === 'number' ? 0 : undefined}
            className={`${inputClass} mt-1`}
            aria-describedby={describedBy}
            placeholder={field.placeholder ? t(field.placeholder) : undefined}
            readOnly={field.readOnly}
            disabled={field.readOnly || disabled}
            value={String(value ?? '')}
            onChange={e => onChange(e.currentTarget.value)}
          />
          <Help id={helpId}>{field.help ? t(field.help) : undefined}</Help>
        </div>
      );
  }
}
