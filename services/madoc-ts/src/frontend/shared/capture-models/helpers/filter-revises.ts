import { CaptureModel } from '../types/capture-model';
import { BaseField } from '../types/field-types';

export function filterRevises<T extends Array<BaseField | CaptureModel['document']>>(items: T, destructive = false) {
  const toRemove = new Set<string>();
  for (const field of items) {
    if (field.revises) {
      toRemove.add(field.revises);
    }
  }
  if (toRemove.size) {
    const rolled = items.filter(item => !toRemove.has(item.id));

    if (destructive) {
      for (const item of rolled) {
        item.revises = undefined;
      }
    }

    return rolled;
  }

  return items;
}
