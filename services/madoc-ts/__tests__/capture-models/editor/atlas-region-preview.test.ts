import { ImageService } from '@iiif/presentation-3';
import { getRegionPreviewUrl } from '../../../src/frontend/shared/capture-models/editor/content-types/Atlas/Atlas.helpers';

const imageService: ImageService = {
  id: 'https://api.digitale-sammlungen.de/iiif/image/v3/bsb00137282_00021',
  type: 'ImageService3',
  profile: 'level2',
  width: 1850,
  height: 2616,
};

test('creates a region preview from a crop-capable service without tile information', () => {
  const box = { x: 100, y: 120, width: 90, height: 150 };
  expect(getRegionPreviewUrl(imageService, box)).toBe(`${imageService.id}/100,120,90,150/90,/0/default.jpg`);
});

test('only falls back to arbitrary crops for services that support them', () => {
  expect(
    getRegionPreviewUrl({ ...imageService, profile: 'level0' }, { x: 1, y: 1, width: 5, height: 5 })
  ).toBeUndefined();
});

test('rounds and clips regions that cross image boundaries', () => {
  expect(getRegionPreviewUrl(imageService, { x: -5.2, y: 2500.1, width: 100, height: 200 })).toBe(
    `${imageService.id}/0,2500,95,116/95,/0/default.jpg`
  );
});
