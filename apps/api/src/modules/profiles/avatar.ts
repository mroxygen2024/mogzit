import sharp from 'sharp';
import { AppError } from '../../middleware/errors.js';

const badPhoto = () =>
  new AppError('VALIDATION_FAILED', 'Choose a JPEG, PNG or WebP photo', {
    photo: ['Unsupported image'],
  });

/** Decodes and re-encodes, so only pixels survive: no EXIF, location or trailing data. */
export async function cleanPhoto(input: Uint8Array): Promise<Uint8Array> {
  try {
    const image = sharp(input, { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format ?? '')) throw badPhoto();
    return await image.rotate().resize(512, 512, { fit: 'cover' }).webp().toBuffer();
  } catch {
    throw badPhoto();
  }
}
