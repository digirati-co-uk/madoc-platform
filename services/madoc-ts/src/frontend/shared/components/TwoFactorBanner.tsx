import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSite, useUser } from '../hooks/use-site';

export function TwoFactorBanner() {
  const { t } = useTranslation();
  const user = useUser();
  const site = useSite();

  if (user?.twoFactorNotice !== 'enrol') return null;

  return (
    <aside
      aria-label={t('Two-factor authentication')}
      className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      {t('Set up two-factor authentication to keep admin access the next time you sign in.')}{' '}
      <a className="font-semibold underline" href={`/s/${encodeURIComponent(site.slug)}/security`}>
        {t('Set up two-factor authentication')}
      </a>
    </aside>
  );
}
