/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { AutocompleteField } from '../../../src/frontend/shared/capture-models/editor/input-types/AutocompleteField/AutocompleteField';
import { DropdownField } from '../../../src/frontend/shared/capture-models/editor/input-types/DropdownField/DropdownField';
import { ModelTranslation } from '../../../src/frontend/shared/capture-models/utility/model-translation';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test('capture labels and custom placeholders switch to Dutch without remounting the fields', async () => {
  const label = 'Accession leaf reference';
  const dropdownPlaceholder = 'Choose an accession category';
  const autocompletePlaceholder = 'Search accession authority';
  const dutch = {
    [label]: 'Aanwinstenbladverwijzing',
    [dropdownPlaceholder]: 'Kies een aanwinstcategorie',
    [autocompletePlaceholder]: 'Zoek in het aanwinstenregister',
  };
  const instance = i18next.createInstance();
  await instance.init({
    lng: 'en',
    fallbackLng: 'en',
    ns: ['madoc', 'capture-models'],
    defaultNS: 'madoc',
    keySeparator: false,
    resources: {
      en: { madoc: {}, 'capture-models': {} },
      nl: { madoc: { [autocompletePlaceholder]: 'Wrong namespace' }, 'capture-models': dutch },
    },
  });

  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const placeholder = (id: string) => container.querySelector(`#${id}`)?.getAttribute('placeholder');

  try {
    await act(async () => {
      root.render(
        <I18nextProvider i18n={instance}>
          <ModelTranslation>{label}</ModelTranslation>
          <DropdownField
            id="category"
            type="dropdown-field"
            label="Material category"
            placeholder={dropdownPlaceholder}
            value={undefined}
            options={[]}
            updateValue={jest.fn()}
          />
          <AutocompleteField
            id="authority"
            type="autocomplete-field"
            label="Authority"
            placeholder={autocompletePlaceholder}
            value={undefined}
            dataSource="/authority/%"
            updateValue={jest.fn()}
          />
        </I18nextProvider>
      );
    });

    expect(container.textContent).toContain(label);
    expect(placeholder('category')).toBe(dropdownPlaceholder);
    expect(placeholder('authority')).toBe(autocompletePlaceholder);

    await act(async () => {
      await instance.changeLanguage('nl');
    });

    expect(container.textContent).toContain(dutch[label]);
    expect(placeholder('category')).toBe(dutch[dropdownPlaceholder]);
    expect(placeholder('authority')).toBe(dutch[autocompletePlaceholder]);
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
