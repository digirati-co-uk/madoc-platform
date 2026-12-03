import React from 'react';
import { useTranslation } from 'react-i18next';

export function ImportMetadataWarning() {
  const { t } = useTranslation();
  return (
    <p role="status" className="my-2 rounded border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      {t('Some imported metadata exceeded the size limit and was shortened or omitted.')}
    </p>
  );
}
