import { object } from '../../iiif/properties';
import type { JsonObject } from '../../iiif/types';

// The iiif_metadata B-tree key also includes the field, locale, source and IDs.
// Budget for field, locale and value together, leaving room for the fixed columns and tuple overhead.
const metadataTextBudget = 2500;

export function limitImportMetadata<T extends JsonObject>(resource: T) {
  let metadataTruncated = false;

  function limitLanguageMap(map: unknown, key: string) {
    if (!object(map)) return map;

    const entries: Array<[string, unknown]> = [];
    for (const [language, values] of Object.entries(map)) {
      if (!Array.isArray(values) || values.length === 0) {
        entries.push([language, values]);
        continue;
      }

      const limit = metadataTextBudget - Buffer.byteLength(key) - Buffer.byteLength(language);
      if (limit < 0) {
        metadataTruncated = true;
        continue;
      }

      entries.push([
        language,
        values.map((value: unknown) => {
          if (typeof value !== 'string' || Buffer.byteLength(value) <= limit) return value;

          metadataTruncated = true;
          const utf8 = Buffer.from(value);
          let end = limit;
          // If the byte boundary falls inside a code point, stop before that code point.
          while (end > 0 && (utf8[end] & 0xc0) === 0x80) end--;
          return utf8.toString('utf8', 0, end);
        }),
      ]);
    }
    return Object.fromEntries(entries);
  }

  function limitPair(pair: JsonObject, key: string) {
    return {
      ...pair,
      label: limitLanguageMap(pair.label, `${key}.label`),
      value: limitLanguageMap(pair.value, `${key}.value`),
    };
  }

  const metadata = Array.isArray(resource.metadata)
    ? resource.metadata.map((entry, index) => (object(entry) ? limitPair(entry, `metadata.${index}`) : entry))
    : resource.metadata;
  const requiredStatement = object(resource.requiredStatement)
    ? limitPair(resource.requiredStatement, 'requiredStatement')
    : resource.requiredStatement;

  return {
    resource: {
      ...resource,
      label: limitLanguageMap(resource.label, 'label'),
      summary: limitLanguageMap(resource.summary, 'summary'),
      metadata,
      requiredStatement,
    } as T,
    metadataTruncated,
  };
}
