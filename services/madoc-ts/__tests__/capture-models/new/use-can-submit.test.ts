import {
  getSubmissionValidation,
  selectorBlocksSubmission,
} from '../../../src/frontend/shared/capture-models/new/hooks/use-can-submit';
import { BaseField } from '../../../src/frontend/shared/capture-models/types/field-types';

function field(value: string, required = false): BaseField {
  return {
    id: 'field',
    type: 'text-field',
    label: 'Image',
    value,
    required,
    selector: {
      id: 'selector',
      type: 'box-selector',
      required: true,
      state: null,
    },
  };
}

test('only requires the selector when an optional field is used', () => {
  expect(selectorBlocksSubmission(field(''))).toBe(false);
  expect(selectorBlocksSubmission(field('Description of image'))).toBe(true);
  expect(selectorBlocksSubmission(field('', true))).toBe(true);
});

test('reports missing field values and image regions separately', () => {
  const optionalField = field('');
  const requiredField = field('', true);
  const document = {
    id: 'document',
    type: 'entity' as const,
    label: 'Document',
    properties: { optional: [optionalField], required: [requiredField] },
  };

  expect(getSubmissionValidation(document)).toEqual({
    missingRequiredFields: true,
    missingRequiredRegions: true,
  });

  requiredField.value = 'Description of image';
  expect(getSubmissionValidation(document)).toEqual({
    missingRequiredFields: false,
    missingRequiredRegions: true,
  });

  requiredField.selector!.revisedBy = [
    { id: 'revised-selector', type: 'box-selector', revisionId: 'draft', state: { x: 1, y: 1, width: 5, height: 5 } },
  ];
  expect(getSubmissionValidation(document, 'draft')).toEqual({
    missingRequiredFields: false,
    missingRequiredRegions: false,
  });
});
