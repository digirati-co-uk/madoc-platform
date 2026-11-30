import { getValue } from '@iiif/helpers';
import { getCanvasImage } from '../../../utility/iiif-image-region';
import type { ApiClient } from '../../../gateway/api';

interface ResourceMetadata {
  label?: string;
  uri?: string;
}

interface CanvasMetadata extends ResourceMetadata {
  image?: ReturnType<typeof getCanvasImage>;
}

interface ManifestMetadata extends ResourceMetadata {
  canvasIndexes?: Map<number, number>;
}

async function readDistinct<T>(ids: number[], reader: (id: number) => Promise<T>): Promise<Map<number, T>> {
  const unique = [...new Set(ids)];
  const metadata = new Map<number, T>();
  const batchSize = 12;
  for (let start = 0; start < unique.length; start += batchSize) {
    const batch = unique.slice(start, start + batchSize);
    const results = await Promise.allSettled(batch.map(reader));
    results.forEach((result, index) => {
      const id = batch[index];
      if (result.status === 'fulfilled') {
        metadata.set(id, result.value);
      } else {
        console.warn('CSV export: resource lookup failed', { id, reason: String(result.reason) });
      }
    });
  }
  return metadata;
}

export async function readExportTargets(
  api: ApiClient,
  manifestIds: number[],
  canvasIds: number[],
  includeIndexes = false
) {
  const [manifests, canvases] = await Promise.all([
    readDistinct<ManifestMetadata>(manifestIds, async id => {
      const { manifest } = await api.getManifestById(id);
      if (!manifest || manifest.source === 'not-found') return {};
      const result: ManifestMetadata = { label: getValue(manifest.label), uri: manifest.source };
      if (includeIndexes) {
        try {
          const { items } = await api.getManifestStructure(id);
          result.canvasIndexes = new Map(items.map((item, index) => [item.id, index] as const));
        } catch (error) {
          console.warn('CSV export: canvas order lookup failed', { id, reason: String(error) });
        }
      }
      return result;
    }),
    readDistinct<CanvasMetadata>(canvasIds, async id => {
      const { canvas } = await api.getCanvasById(id);
      return canvas
        ? {
            label: getValue(canvas.label),
            uri: canvas.source_id,
            image: includeIndexes
              ? getCanvasImage(canvas.source_id, canvas.width, canvas.height, canvas.items)
              : undefined,
          }
        : {};
    }),
  ]);
  return { manifests, canvases };
}
