import React from 'react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';

export function DocumentLanguage() {
  const { i18n } = useTranslation();

  return <Helmet htmlAttributes={{ lang: i18n.language }} />;
}
