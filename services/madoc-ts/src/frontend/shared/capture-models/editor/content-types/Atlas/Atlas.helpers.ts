import { supports } from '@atlas-viewer/iiif-image-api';
import { ImageService } from '@iiif/presentation-3';
import { useCallback } from 'react';
import { getCroppedImageUrl } from '../../../../../../utility/get-cropped-image-from-service';
import { createContext } from '../../../helpers/create-context';

export const [useImageServiceContext, ImageServiceContext] = createContext<ImageService>('ImageService');

interface BoxRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getRegionPreviewUrl(imageService: ImageService, box?: BoxRegion | null) {
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite)) {
    return undefined;
  }

  const tileWidth = imageService.tiles?.[0]?.width;
  // Tiles are optional. A service that supports pixel regions and width scaling can still provide a crop.
  if (!tileWidth && !supports(imageService, { extraFeatures: ['regionByPx', 'sizeByW'] })[0]) {
    return undefined;
  }

  const x = Math.max(0, Math.floor(box.x));
  const y = Math.max(0, Math.floor(box.y));
  const w = Math.min(imageService.width ?? Infinity, Math.ceil(box.x + box.width)) - x;
  const h = Math.min(imageService.height ?? Infinity, Math.ceil(box.y + box.height)) - y;
  if (w <= 0 || h <= 0 || box.width <= 0 || box.height <= 0) {
    return undefined;
  }

  return (
    getCroppedImageUrl(imageService, { region: { x, y, w, h }, width: Math.min(w, tileWidth || 256) }) ?? undefined
  );
}

export function useCroppedRegion() {
  const imageService = useImageServiceContext();
  return useCallback((box?: BoxRegion | null) => getRegionPreviewUrl(imageService, box), [imageService]);
}
