import React from 'react';
import { useTranslation } from 'react-i18next';

export function TwoFactorEnrollment({ enabled }: { enabled: boolean }) {
  const { t } = useTranslation();
  const colors = enabled ? 'bg-green-100 text-green-900' : 'bg-slate-100 text-slate-700';

  return (
    <span className={`inline-block whitespace-nowrap rounded px-2 py-1 text-sm font-medium ${colors}`}>
      {enabled ? t('Enabled') : t('Disabled')}
    </span>
  );
}
