import { getEffectiveDocument } from '../frontend/shared/capture-models/helpers/get-effective-document';
import { isEntity } from '../frontend/shared/capture-models/helpers/is-entity';
import { resolveSelector } from '../frontend/shared/capture-models/helpers/resolve-selector';
import type { CaptureModel } from '../frontend/shared/capture-models/types/capture-model';
import type { BaseSelector } from '../frontend/shared/capture-models/types/selector-types';
import { getEntityLabel } from '../frontend/shared/capture-models/utility/get-entity-label';

interface AnnotationTraversalOptions {
  tabularSelectors: Map<string, BaseSelector>;
  selectorsOnly: boolean;
  includeUnlocated: boolean;
}

export function visitCaptureModelAnnotations(
  document: CaptureModel['document'],
  options: AnnotationTraversalOptions,
  emit: (id: string, value: unknown, selector?: BaseSelector) => void
): void {
  function visit(entity: CaptureModel['document'], hasParentAnnotation: boolean, inherited?: BaseSelector) {
    const resolved = entity.selector && resolveSelector(entity.selector, undefined, true);
    const selector = resolved?.state ? resolved : undefined;
    const label = selector ? getEntityLabel(entity) : undefined;
    if (selector && label) emit(entity.id, label, selector);

    const hasAnnotation = hasParentAnnotation || Boolean(selector && label);
    const inheritedRegion = selector ? (label ? undefined : selector) : inherited;
    for (const items of Object.values(entity.properties)) {
      for (const item of items) {
        if (isEntity(item)) {
          visit(item, hasAnnotation, inheritedRegion);
          continue;
        }
        if (item.type === 'hidden' || item.type === 'hidden-field') continue;
        const value: unknown = item.value;
        if (value === null || value === undefined || value === '') continue;
        const fieldSelector =
          options.tabularSelectors.get(item.id) || (item.selector && resolveSelector(item.selector, undefined, true));
        const target = fieldSelector?.state ? fieldSelector : inheritedRegion;
        if (options.selectorsOnly) {
          if (!target || (typeof value !== 'string' && !isTerm(value))) continue;
        } else if (!target && (hasAnnotation || !options.includeUnlocated || !item.revision)) {
          continue;
        }
        emit(item.id, value, target);
      }
    }
  }

  visit(getEffectiveDocument(document), false);
}

function isTerm(value: unknown): boolean {
  return !!value && typeof value === 'object' && 'uri' in value && typeof value.uri === 'string';
}
