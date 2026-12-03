import { Revisions } from '../../editor/stores/revisions';
import { isEntity } from '../../helpers/is-entity';
import { resolveSelector } from '../../helpers/resolve-selector';
import { CaptureModel } from '../../types/capture-model';
import { BaseField } from '../../types/field-types';
import { isEmptyFieldList } from '../../utility/is-field-list-empty';

export function selectorBlocksSubmission(fieldOrEntity: BaseField | CaptureModel['document'], revisionId?: string) {
  if (!fieldOrEntity.selector) {
    return false;
  }

  const selector = resolveSelector(fieldOrEntity.selector, revisionId);
  if (!selector?.required || selector.state) {
    return false;
  }

  return isEntity(fieldOrEntity) || !!fieldOrEntity.required || !isEmptyFieldList([fieldOrEntity]);
}

export function getSubmissionValidation(document?: CaptureModel['document'] | null, revisionId?: string) {
  let missingRequiredFields = false;
  let missingRequiredRegions = false;

  // Validate the top-level properties of the model root being edited.
  for (const property of Object.values(document?.properties ?? {})) {
    for (const item of property ?? []) {
      if (item.required && (isEntity(item) || !item.value)) {
        missingRequiredFields = true;
      }
      if (selectorBlocksSubmission(item, revisionId)) {
        missingRequiredRegions = true;
      }
    }
  }

  return { missingRequiredFields, missingRequiredRegions };
}

export function useSubmissionValidation() {
  const revision = Revisions.useStoreState(state => state.currentRevision);
  return getSubmissionValidation(revision?.document, revision?.revision.id);
}
