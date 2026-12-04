/** @jest-environment jsdom */
import i18next from 'i18next';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { DocumentLanguage } from '../../../../src/frontend/shared/components/DocumentLanguage';

const nextFrame = () => new Promise<void>(resolve => window.requestAnimationFrame(() => resolve()));

test('updates the document language when the interface language changes', async () => {
  const i18n = i18next.createInstance();
  await i18n.init({ lng: 'en', resources: { en: { translation: {} }, cy: { translation: {} } } });

  const root = createRoot(document.createElement('div'));
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  try {
    act(() =>
      root.render(
        <I18nextProvider i18n={i18n}>
          <DocumentLanguage />
        </I18nextProvider>
      )
    );
    await nextFrame();
    expect(document.documentElement.lang).toBe('en');

    await act(async () => {
      await i18n.changeLanguage('cy');
    });
    await nextFrame();
    expect(document.documentElement.lang).toBe('cy');
  } finally {
    act(() => root.unmount());
    await nextFrame();
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  }
});
