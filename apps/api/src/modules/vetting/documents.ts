import { CREDENTIAL_FILE_TYPES } from '@mogzit/contracts';
import sharp from 'sharp';
import { AppError } from '../../middleware/errors.js';

const MIN_EDGE = 600;
// Visible markers only. This is not a malware scan: compressed objects are not inspected.
const ACTIVE_PDF = /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|Encrypt)\b/;

const MESSAGES = {
  type: 'Choose a PDF, JPEG, PNG or WebP file',
  small: 'The photo is too small to read',
  unsafe: 'This PDF is locked or contains scripts or attachments',
};
const reject = (problem: keyof typeof MESSAGES) =>
  new AppError('VALIDATION_FAILED', MESSAGES[problem], { file: [problem] });

/**
 * Trusts the content, never the declared type. Images are re-encoded, which drops metadata.
 * Says nothing about whether the document is genuine: a reviewer decides that.
 */
export async function cleanDocument(input: Buffer): Promise<{ data: Buffer; contentType: string }> {
  if (input.subarray(0, 5).toString('latin1') === '%PDF-') {
    if (ACTIVE_PDF.test(input.toString('latin1'))) throw reject('unsafe');
    return { data: input, contentType: 'application/pdf' };
  }
  const source = sharp(input, { limitInputPixels: 40_000_000 });
  const meta = await source.metadata().catch(() => null);
  const allowed: readonly string[] = CREDENTIAL_FILE_TYPES;
  if (!meta || !allowed.includes(`image/${meta.format}`)) throw reject('type');
  if (Math.min(meta.width, meta.height) < MIN_EDGE) throw reject('small');
  const data = await source
    .rotate()
    .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer()
    .catch(() => {
      throw reject('type');
    });
  return { data, contentType: 'image/jpeg' };
}
