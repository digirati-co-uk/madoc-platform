import {
  createImageServiceRequest,
  ImageServiceImageRequest,
  imageServiceRequestToString,
  RegionParameter,
} from '@atlas-viewer/iiif-image-api';
import { ImageService } from '@iiif/presentation-3';

export function getCroppedImageUrl(
  imageService: ImageService,
  options: { region?: RegionParameter; width?: number } = {}
) {
  const id = imageService.id || imageService['@id'];
  if (!id) {
    return null;
  }

  const request = createImageServiceRequest({ ...imageService, id } as ImageService);
  return imageServiceRequestToString({
    ...request,
    type: 'image',
    region: options.region || { full: true },
    size: { width: options.width || 256, max: false, confined: false, upscaled: false },
  } as ImageServiceImageRequest);
}

export async function getCroppedImageFromService(
  imageService: ImageService,
  options: { validate?: boolean; region?: RegionParameter; width?: number; height?: number } = {}
) {
  const url = getCroppedImageUrl(imageService, options);
  if (options.validate === false) {
    return url;
  }

  if (url) {
    const image = await fetch(url, {
      method: 'HEAD',
    });
    if (image.ok) {
      return url;
    }
    return null;
  }
  return null;
}
