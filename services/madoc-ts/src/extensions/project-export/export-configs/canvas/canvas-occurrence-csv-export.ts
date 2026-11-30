import { getEffectiveDocument } from '../../../../frontend/shared/capture-models/helpers/get-effective-document';
import { isEntity } from '../../../../frontend/shared/capture-models/helpers/is-entity';
import { resolveSelector } from '../../../../frontend/shared/capture-models/helpers/resolve-selector';
import type { CaptureModel } from '../../../../frontend/shared/capture-models/types/capture-model';
import type { BaseSelector } from '../../../../frontend/shared/capture-models/types/selector-types';
import { getCanvasImage, imageRegionColumns } from '../../../../utility/iiif-image-region';
import { ExportFile } from '../../server-export';
import type { ExportConfig } from '../../types';
import { geometryColumns } from '../../utils/geometry-columns';

function effectiveSelector(selector?: BaseSelector) {
  const resolved = selector && resolveSelector(selector, undefined, true);
  return resolved?.state ? resolved : undefined;
}

export function* captureModelOccurrences(
  document: CaptureModel['document'],
  path: string[] = [],
  inherited?: BaseSelector,
  image?: ReturnType<typeof getCanvasImage>
): Generator<
  {
    occurrence_id: string;
    entity_id: string;
    field_key: string;
    field_path: string;
    revision_id: string;
    value: string;
  } & ReturnType<typeof geometryColumns> &
    ReturnType<typeof imageRegionColumns>
> {
  const entitySelector = effectiveSelector(document.selector) ?? inherited;
  for (const [key, items] of Object.entries(document.properties)) {
    for (const item of items) {
      const fieldPath = [...path, key];
      if (isEntity(item)) {
        yield* captureModelOccurrences(item, fieldPath, entitySelector, image);
        continue;
      }
      if (!item.revision || item.value == null || item.type === 'hidden' || item.type === 'hidden-field') continue;
      const value: unknown = item.value;
      const selector = effectiveSelector(item.selector) ?? entitySelector;
      yield {
        occurrence_id: item.id,
        entity_id: document.id,
        field_key: key,
        field_path: JSON.stringify(fieldPath),
        revision_id: item.revision,
        value: typeof value === 'string' ? value : JSON.stringify(value),
        ...geometryColumns(selector),
        ...imageRegionColumns(image, selector),
      };
    }
  }
}

export const canvasOccurrenceCsvExport: ExportConfig = {
  type: 'canvas-occurrence-csv-export',
  supportedTypes: ['canvas'],
  supportedContexts: ['project_id'],
  metadata: {
    label: { en: ['Field occurrences CSV'] },
    description: { en: ['One row per published field occurrence, including repeated values and regions.'] },
    filePatterns: ['/manifests/{manifest}/csv/{project_id}/occurrences/{canvas}.csv'],
  },
  async exportData(subject, { api, context, subjectParent, config }) {
    if (context?.type !== 'project' || subjectParent?.type !== 'manifest') return [];
    const projectId = context.id;
    const manifestId = subjectParent.id;
    const { models }: { models: CaptureModel[] } = await api.getSiteCanvasPublishedModels(subject.id, {
      project_id: projectId,
      format: 'capture-model',
    });
    if (!models.length) return [];
    const { canvas } = await api.getCanvasById(subject.id);
    const image = getCanvasImage(canvas.source_id, canvas.width, canvas.height, canvas.items);
    const data = models.flatMap(model =>
      Array.from(captureModelOccurrences(getEffectiveDocument(model.document), [], undefined, image), row => ({
        model_id: model.id,
        ...row,
      }))
    );
    if (!data.length) return [];

    const [manifest, structure] = await Promise.all([
      api.getManifestById(manifestId),
      config?.canvas_index === undefined ? api.getManifestStructure(manifestId) : undefined,
    ]);
    const canvasIndex = config?.canvas_index ?? structure?.items.findIndex(item => item.id === subject.id);
    return [
      await ExportFile.csv(
        data.map(row => ({
          project_id: projectId,
          madoc_manifest_id: manifestId,
          madoc_canvas_id: subject.id,
          canvas_index: canvasIndex >= 0 ? canvasIndex : undefined,
          original_manifest_id: manifest.manifest.source,
          original_canvas_id: canvas.source_id,
          ...row,
        })),
        `/manifests/${manifestId}/csv/${projectId}/occurrences/${subject.id}.csv`
      ),
    ];
  },
};
