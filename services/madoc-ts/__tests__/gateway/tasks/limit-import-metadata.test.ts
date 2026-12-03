import { limitImportMetadata } from '../../../src/gateway/helpers/limit-import-metadata';

function bytes(key: string, language: string, value: string) {
  return Buffer.byteLength(key) + Buffer.byteLength(language) + Buffer.byteLength(value);
}

test('leaves short, multilingual metadata and non-metadata unchanged', () => {
  const resource = {
    label: { en: ['Book'], cy: ['Llyfr'] },
    summary: { en: ['Summary'] },
    metadata: [{ label: { en: ['Author'] }, value: { en: ['One', 'Two'], none: ['Other'] } }],
    requiredStatement: { label: { en: ['Credit'] }, value: { en: ['Library'] } },
    seeAlso: [{ id: 'https://example.test/data', label: { en: ['x'.repeat(4000)] } }],
  };

  expect(limitImportMetadata(resource)).toEqual({ resource, metadataTruncated: false });
});

test('trims every indexed descriptive field without splitting UTF-8 code points', () => {
  const long = '😀'.repeat(900);
  const resource = {
    label: { en: [long] },
    summary: { en: [long] },
    metadata: [{ label: { en: [long] }, value: { en: [long, 'Keep me'], cy: ['Cadwch fi'] } }],
    requiredStatement: { label: { en: [long] }, value: { en: [long] } },
  };

  const limited = limitImportMetadata(resource);
  expect(limited.metadataTruncated).toBe(true);
  const fields = {
    label: limited.resource.label.en[0],
    summary: limited.resource.summary.en[0],
    'metadata.0.label': limited.resource.metadata[0].label.en[0],
    'metadata.0.value': limited.resource.metadata[0].value.en[0],
    'requiredStatement.label': limited.resource.requiredStatement.label.en[0],
    'requiredStatement.value': limited.resource.requiredStatement.value.en[0],
  };
  for (const [key, value] of Object.entries(fields)) {
    expect(bytes(key, 'en', value)).toBeLessThanOrEqual(2500);
    expect(bytes(key, 'en', value + '😀')).toBeGreaterThan(2500);
    expect(value).toMatch(/^(?:😀)+$/u);
  }

  expect(limited.resource.metadata[0].value).toMatchObject({
    en: [fields['metadata.0.value'], 'Keep me'],
    cy: ['Cadwch fi'],
  });
  expect(resource.label.en[0]).toBe(long);
});

test('includes locale bytes in the budget and drops a locale that cannot fit on its own', () => {
  const en = 'a'.repeat(2493);
  const locale = 'x'.repeat(2500);
  const resource = { label: { en: [en, en + 'b'], [locale]: ['Omit this value'] } };
  const limited = limitImportMetadata(resource);

  expect(limited).toMatchObject({ resource: { label: { en: [en, en] } }, metadataTruncated: true });
  expect(limited.resource.label[locale]).toBeUndefined();
});
