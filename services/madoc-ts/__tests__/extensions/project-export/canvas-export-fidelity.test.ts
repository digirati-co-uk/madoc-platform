/** @jest-environment node */
import cache from 'memory-cache';
import { canvasAnnotationExport } from '../../../src/extensions/project-export/export-configs/canvas/canvas-annotation-export';
import { canvasModelExport } from '../../../src/extensions/project-export/export-configs/canvas/canvas-model-export';
import { captureModelOccurrences } from '../../../src/extensions/project-export/export-configs/canvas/canvas-occurrence-csv-export';
import type { ExportDataOptions } from '../../../src/extensions/project-export/types';
import { getEffectiveDocument } from '../../../src/frontend/shared/capture-models/helpers/get-effective-document';
import { serialiseCaptureModel } from '../../../src/frontend/shared/capture-models/helpers/serialise-capture-model';
import type { CaptureModel } from '../../../src/frontend/shared/capture-models/types/capture-model';
import { captureModelFieldToW3CAnnotation } from '../../../src/utility/model-annotation-helpers';
import { getCanvasImage, getImageRegionUrl } from '../../../src/utility/iiif-image-region';
import { visitCaptureModelAnnotations } from '../../../src/utility/visit-capture-model-annotations';

afterEach(() => cache.clear());

const selector = (id: string, x: number) => ({
  id,
  type: 'box-selector',
  state: { x, y: 0, width: 10, height: 10 },
});
const polygon = {
  id: 'polygon',
  type: 'polygon-selector',
  state: {
    shape: {
      points: [
        [0, 0],
        [10, 10],
        [5, 10],
      ],
    },
  },
};
const field = (id: string, value: unknown, revises?: string) => ({
  id,
  type: 'text-field',
  label: 'Name',
  value,
  revises,
  revision: 'accepted',
});
const person = (id: string, x: number, value: string): CaptureModel['document'] => ({
  id,
  type: 'entity',
  label: 'Person',
  labelledBy: 'name',
  allowMultiple: true,
  selector: selector(id, x),
  properties: { name: [field(`${id}-old`, 'old'), field(`${id}-name`, value, `${id}-old`)] },
});
const document: CaptureModel['document'] = {
  id: 'root',
  label: 'Petition',
  type: 'entity',
  properties: {
    people: [
      {
        id: 'template',
        label: 'Person',
        type: 'entity',
        allowMultiple: true,
        properties: { name: [{ ...field('blank', null), revision: undefined }] },
      },
      person('first', 100, 'First'),
      person('second', 200, 'Second'),
    ],
    values: [{ ...field('false', false), selector: polygon }, field('zero', 0), field('null', null)],
  },
};

test('simplified JSON preserves current regions and meaningful false and zero values', () => {
  expect(
    serialiseCaptureModel(getEffectiveDocument(document), { addSelectors: true, normalisedValueLists: true })
  ).toEqual({
    people: [
      { properties: {} },
      { properties: { name: 'First' }, selector: selector('first', 100).state },
      { properties: { name: 'Second' }, selector: selector('second', 200).state },
    ],
    values: [{ value: false, selector: polygon.state }, { value: 0 }],
  });
});

test('W3C annotations retain separate targets and the current typed values', () => {
  const options = {
    madocCanvasId: 4,
    gatewayHost: 'https://madoc.test',
    path: '/canvas/4/models',
    canvas: 'https://iiif.test/canvas',
  };
  const annotations: ReturnType<typeof captureModelFieldToW3CAnnotation>[] = [];
  visitCaptureModelAnnotations(
    document,
    { includeUnlocated: true, selectorsOnly: false, tabularSelectors: new Map() },
    (id, value, region) => annotations.push(captureModelFieldToW3CAnnotation(id, value, region, options))
  );
  expect(annotations).toHaveLength(4);
  expect(annotations[0]).toMatchObject({
    target: 'https://iiif.test/canvas#xywh=100,0,10,10',
    body: { value: 'First' },
  });
  expect(annotations[1]).toMatchObject({
    target: 'https://iiif.test/canvas#xywh=200,0,10,10',
    body: { value: 'Second' },
  });
  expect(annotations[2]).toMatchObject({ target: { selector: { type: 'SvgSelector' } }, body: { value: 'false' } });
  expect(annotations[3]).toMatchObject({ target: 'https://iiif.test/canvas', body: { value: '0' } });
});

test('occurrences preserve field identity and inherit only their own entity geometry', () => {
  const rows = [...captureModelOccurrences(getEffectiveDocument(document))];
  expect(rows.map(({ occurrence_id, value, x }) => [occurrence_id, value, x])).toEqual([
    ['first-name', 'First', 100],
    ['second-name', 'Second', 200],
    ['false', 'false', undefined],
    ['zero', '0', undefined],
  ]);
});

test('exports project-scoped resolved W3C and preserves multiple models sharing a canvas path', async () => {
  const getSiteCanvasPublishedModels = jest.fn(async (_canvas, query) =>
    query.format === 'w3c-annotation'
      ? { type: 'AnnotationPage', items: [] }
      : { models: [{ id: 'second' }, { id: 'first' }] }
  );
  const options = {
    api: { getSiteCanvasPublishedModels, getProject: async () => ({}) },
    config: { include_unlocated: true },
    subjectParent: { type: 'manifest', id: 4 },
    context: { type: 'project', id: 3 },
  } as unknown as ExportDataOptions;
  const subject = { type: 'canvas' as const, id: 5 };
  const annotations = await canvasAnnotationExport.exportData(subject, options);
  expect(getSiteCanvasPublishedModels).toHaveBeenCalledWith(5, {
    format: 'w3c-annotation',
    project_id: 3,
    include_unlocated: true,
    include_image_regions: true,
  });
  expect(annotations?.[0].path).toBe('/manifests/4/annotations/3/w3c-annotation/5.json');
  const models = await canvasModelExport.exportData(subject, options);
  expect(models).toHaveLength(1);
  expect(JSON.parse(models?.[0].content.value ?? '{}')).toEqual({ models: [{ id: 'first' }, { id: 'second' }] });
});

test('generates IIIF box and polygon crop URLs for a single aligned image', () => {
  const source = 'https://example.org/canvas';
  const service = { id: 'https://example.org/iiif/image', type: 'ImageService3', profile: 'level1' };
  const painting = {
    motivation: 'painting',
    target: source,
    body: { type: 'Image', width: 300, height: 300, service: [service] },
  };
  const image = getCanvasImage(source, 300, 300, [{ items: [painting] }]);
  expect(getImageRegionUrl(image, selector('box', 100))).toContain('/100,0,10,10/10,/0/default.jpg');
  expect(getImageRegionUrl(image, polygon)).toContain('/0,0,10,10/10,/0/default.jpg');
  expect(getImageRegionUrl(image, selector('clipped', 295))).toContain('/295,0,5,10/5,/0/default.jpg');
  expect(getImageRegionUrl(image, selector('outside', 300))).toBeUndefined();
  expect(getCanvasImage(source, 300, 300, [{ items: [painting, painting] }])).toBeUndefined();
  expect(getCanvasImage(source, 301, 300, [{ items: [painting] }])).toBeUndefined();
  expect(
    getCanvasImage(source, 300, 300, [{ items: [{ ...painting, target: source + '#xywh=0,0,100,100' }] }])
  ).toBeUndefined();
  const level0 = { ...painting, body: { ...painting.body, service: [{ ...service, profile: 'level0' }] } };
  expect(
    getImageRegionUrl(getCanvasImage(source, 300, 300, [{ items: [level0] }]), selector('box', 100))
  ).toBeUndefined();
  const v2 = {
    ...painting,
    body: { ...painting.body, service: [{ '@id': service.id, profile: 'http://iiif.io/api/image/2/level1.json' }] },
  };
  expect(getImageRegionUrl(getCanvasImage(source, 300, 300, [{ items: [v2] }]), selector('box', 100))).toContain(
    '/100,0,10,10/'
  );
});
