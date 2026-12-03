import type { ImageService } from '@iiif/presentation-3';
import type { BaseSelector } from '../frontend/shared/capture-models/types/selector-types';
import { getCroppedImageUrl } from './get-cropped-image-from-service';

interface CanvasImage {
  service: ImageService;
  width: number;
  height: number;
  supportsCrop: boolean;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}

/** Locate a single painting with a one-to-one mapping from canvas to image pixels. */
export function getCanvasImage(
  source: string | undefined,
  width: unknown,
  height: unknown,
  items: unknown
): CanvasImage | undefined {
  if (
    !source ||
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0
  )
    return;

  const paintings = list(items)
    .flatMap(page => list(record(page)?.items))
    .map(record)
    .filter(annotation => list(annotation?.motivation).includes('painting'));
  const [painting] = paintings;
  if (paintings.length !== 1 || !painting || painting.target !== source) return;

  const [body] = list(painting.body);
  const image = record(body);
  if (list(painting.body).length !== 1 || image?.type !== 'Image' || image.width !== width || image.height !== height)
    return;

  for (const candidate of list(image.service)) {
    const service = record(candidate);
    if (!service) continue;
    const id = service.id ?? service['@id'];
    if (typeof id !== 'string' || !/^https?:\/\/[^/?#]+\/[^?#]+$/i.test(id)) continue;
    const profiles = list(service.profile);
    const type = service.type ?? service['@type'];
    const isImageService =
      type === 'ImageService2' ||
      type === 'ImageService3' ||
      (type === undefined &&
        profiles.some(
          profile =>
            typeof profile === 'string' && /^https?:\/\/iiif\.io\/api\/image\/2\/level[012]\.json$/.test(profile)
        ));
    if (
      !isImageService ||
      (service.width !== undefined && service.width !== width) ||
      (service.height !== undefined && service.height !== height)
    )
      continue;

    // A reduced or pre-cropped painting body does not establish source pixel dimensions.
    if (typeof image.id === 'string' && image.id.startsWith(id.replace(/\/$/, '') + '/')) {
      const request = image.id.slice(id.replace(/\/$/, '').length + 1);
      if (!/^full\/(?:full|max)\/0\//.test(request) && service.width !== width) continue;
      if (!request.startsWith('full/') || request.split('/')[2] !== '0') continue;
    }

    const features = [...list(service.extraFeatures), ...profiles.flatMap(profile => list(record(profile)?.supports))];
    const supportsCrop =
      profiles.some(profile => typeof profile === 'string' && /(?:^|\/)level[12](?:\.json)?$/.test(profile)) ||
      (features.includes('regionByPx') && features.includes('sizeByW'));
    return {
      service: { ...service, id: id.replace(/\/$/, '') } as ImageService,
      width,
      height,
      supportsCrop,
    };
  }
}

function selectorBounds(selector: BaseSelector) {
  if (selector.type === 'box-selector') {
    const { x, y, width, height } = selector.state;
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return;
    return { left: x, top: y, right: x + width, bottom: y + height };
  }
  if (selector.type !== 'polygon-selector') return;
  const points = selector.state.shape?.points;
  if (!Array.isArray(points) || points.length < 3) return;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const point of points) {
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return;
    left = Math.min(left, point[0]);
    top = Math.min(top, point[1]);
    right = Math.max(right, point[0]);
    bottom = Math.max(bottom, point[1]);
  }
  return { left, top, right, bottom };
}

export function getImageRegionUrl(image?: CanvasImage, selector?: BaseSelector): string | undefined {
  if (!image?.supportsCrop || !selector?.state) return;
  const bounds = selectorBounds(selector);
  if (!bounds || bounds.left >= bounds.right || bounds.top >= bounds.bottom) return;
  const x = Math.max(0, Math.floor(bounds.left));
  const y = Math.max(0, Math.floor(bounds.top));
  const w = Math.min(image.width, Math.ceil(bounds.right)) - x;
  const h = Math.min(image.height, Math.ceil(bounds.bottom)) - y;
  if (w <= 0 || h <= 0) return;
  return getCroppedImageUrl(image.service, { region: { x, y, w, h }, width: Math.min(w, 256) }) ?? undefined;
}

export function imageRegionColumns(image?: CanvasImage, selector?: BaseSelector) {
  return {
    image_service_url: image?.service.id,
    image_region_url: getImageRegionUrl(image, selector),
  };
}
