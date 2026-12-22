import { PARAGRAPHS_PROFILE } from '../extensions/capture-models/Paragraphs/Paragraphs.helpers';
import { getEffectiveDocument } from '../frontend/shared/capture-models/helpers/get-effective-document';
import { isEntity } from '../frontend/shared/capture-models/helpers/is-entity';
import { resolveSelector } from '../frontend/shared/capture-models/helpers/resolve-selector';
import type { CaptureModel } from '../frontend/shared/capture-models/types/capture-model';
import type { BaseSelector } from '../frontend/shared/capture-models/types/selector-types';
import { getEntityLabel } from '../frontend/shared/capture-models/utility/get-entity-label';
import { boxSelectorToXYWH } from './model-annotation-helpers';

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
  function visit(entity: CaptureModel['document'], parentLabel?: string, inherited?: BaseSelector, inOcr = false) {
    const ocr = inOcr || (options.selectorsOnly && entity.profile === PARAGRAPHS_PROFILE);
    const selector = locatedSelector(entity.selector, ocr);
    const label = selector ? getEntityLabel(entity) : undefined;
    // A single line or word can supply the entire label of its enclosing OCR region.
    if (selector && label && (!ocr || label !== parentLabel)) emit(entity.id, label, selector);

    const regionLabel = label || parentLabel;
    const inheritedRegion = selector ? (label ? undefined : selector) : inherited;
    for (const items of Object.values(entity.properties)) {
      for (const item of items) {
        if (isEntity(item)) {
          visit(item, regionLabel, inheritedRegion, ocr);
          continue;
        }
        if (item.type === 'hidden' || item.type === 'hidden-field') continue;
        const value: unknown = item.value;
        if (value === null || value === undefined || value === '') continue;
        if (ocr && value === regionLabel) continue;
        const fieldSelector = options.tabularSelectors.get(item.id) || locatedSelector(item.selector, ocr);
        const target = fieldSelector?.state ? fieldSelector : inheritedRegion;
        if (options.selectorsOnly) {
          if (!target || (typeof value !== 'string' && !isTerm(value))) continue;
        } else if (!target && (regionLabel || !options.includeUnlocated || !item.revision)) {
          continue;
        }
        emit(item.id, value, target);
      }
    }
  }

  visit(getEffectiveDocument(document));
}

function locatedSelector(selector: BaseSelector | undefined, ocr: boolean) {
  const resolved = selector && resolveSelector(selector, undefined, true);
  if (!resolved?.state) return;
  // OKRA uses an empty box when the XML omits coordinates. Prefer a located child in that case.
  if (ocr && resolved.type === 'box-selector' && !boxSelectorToXYWH(resolved)) return;
  return resolved;
}

function isTerm(value: unknown): boolean {
  return !!value && typeof value === 'object' && 'uri' in value && typeof value.uri === 'string';
}
