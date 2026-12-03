import React from 'react';
import { blockEditorFor } from '../../../extensions/page-blocks/block-editor-for';
import { LocaleString } from '../../shared/components/LocaleString';
import { usePage } from '../pages/loaders/page-loader';

export function PageTitle() {
  const { data } = usePage();

  return data?.page ? (
    <h1>
      <LocaleString>{data.page.title}</LocaleString>
    </h1>
  ) : null;
}

blockEditorFor(PageTitle, {
  type: 'default.PageTitle',
  label: 'Page title',
  requiredContext: ['page'],
  editor: {},
});
