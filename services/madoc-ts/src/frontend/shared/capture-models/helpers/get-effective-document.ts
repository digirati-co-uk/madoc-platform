import type { CaptureModel } from '../types/capture-model';
import type { BaseField } from '../types/field-types';
import { filterRevises } from './filter-revises';
import { isEntity, isEntityList } from './is-entity';

/** Project the current values from a document whose revisions have already been filtered. */
export function getEffectiveDocument(document: CaptureModel['document']): CaptureModel['document'] {
  return {
    ...document,
    properties: Object.fromEntries(
      Object.entries(document.properties).map(([key, items]): [string, BaseField[] | CaptureModel['document'][]] => {
        const effective = filterRevises(items);
        if (isEntityList(items)) {
          return [key, effective.filter(isEntity).map(getEffectiveDocument)];
        }
        return [key, effective.filter((item): item is BaseField => !isEntity(item))];
      })
    ),
  };
}
