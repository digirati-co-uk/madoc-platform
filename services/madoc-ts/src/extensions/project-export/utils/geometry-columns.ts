import type { BaseSelector } from '../../../frontend/shared/capture-models/types/selector-types';

export function geometryColumns(selector?: BaseSelector) {
  const geometry = selector?.state;
  const box = selector?.type === 'box-selector' && geometry;
  return {
    selector_type: geometry ? selector?.type : undefined,
    selector_geometry: geometry ? JSON.stringify(geometry) : undefined,
    x: box?.x,
    y: box?.y,
    width: box?.width,
    height: box?.height,
  };
}
