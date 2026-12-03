import { useSystemConfig } from '../../../shared/hooks/use-site';
import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { AuthPreviewKind, buildAuthPreviewDocument } from './auth-preview';
import type { SettingsValues } from './settings-model';
import { SettingsButton as Button } from './SettingsButton';

interface AuthMessagesEditorProps {
  values: SettingsValues;
  /** The message fields. Focusing one switches the preview to the form it belongs to. */
  children: React.ReactNode;
}

const TABS: Array<{ kind: AuthPreviewKind; label: string }> = [
  { kind: 'login', label: 'Login' },
  { kind: 'register', label: 'Register' },
];

const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** Two panels: the message fields on the left, a live preview of the form they appear in on the right. */
export function AuthMessagesEditor({ values, children }: AuthMessagesEditorProps) {
  const { t } = useTranslation();
  const systemConfig = useSystemConfig();
  const [kind, setKind] = useState<AuthPreviewKind>('login');

  const document = useMemo(
    () =>
      buildAuthPreviewDocument(
        kind,
        {
          header: text(values[kind === 'login' ? 'system.loginHeader' : 'system.registerHeader']),
          footer: text(values[kind === 'login' ? 'system.loginFooter' : 'system.registerFooter']),
          accent: text(values['system.accentColor']),
          registrations: !!systemConfig?.enableRegistrations,
        },
        text => t(text)
      ),
    [kind, values, t, systemConfig?.enableRegistrations]
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <div
        className="min-w-0"
        onFocusCapture={event => {
          const id = (event.target as HTMLElement).id || '';
          if (id.includes('system.login')) setKind('login');
          else if (id.includes('system.register')) setKind('register');
        }}
      >
        {children}
      </div>
      <div className="sticky top-4 min-w-0 rounded border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div role="tablist" aria-label={t('Preview')} className="flex gap-1">
            {TABS.map(tab => (
              <Button
                key={tab.kind}
                type="button"
                role="tab"
                size="sm"
                variant={kind === tab.kind ? 'soft' : 'ghost'}
                aria-selected={kind === tab.kind}
                onClick={() => setKind(tab.kind)}
              >
                {t(tab.label)}
              </Button>
            ))}
          </div>
          <span className="text-xs text-slate-500">{t('Preview')}</span>
        </div>
        <iframe
          title={kind === 'login' ? t('Login form preview') : t('Registration form preview')}
          sandbox=""
          srcDoc={document}
          className="h-[26rem] w-full rounded border border-slate-200 bg-white"
        />
        <p className="m-0 mt-2 text-xs text-slate-500">
          {t('An approximation. Your theme’s fonts and colours apply on the live site.')}
        </p>
      </div>
    </div>
  );
}
