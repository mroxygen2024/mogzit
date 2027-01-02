import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { KycImageProblem } from '@mogzit/contracts';
import sharp from 'sharp';
import { AppError } from '../../middleware/errors.js';

// Uncalibrated starting points; tune with real devices before a pilot.
const MIN_EDGE = { document: 600, selfie: 480 } as const;
const MIN_SHARPNESS = 6;
const BRIGHTNESS = { min: 50, max: 220 } as const;

const MESSAGES: Record<KycImageProblem, string> = {
  type: 'Choose a JPEG, PNG or WebP photo',
  small: 'The photo is too small',
  blurry: 'The photo is blurry',
  dark: 'The photo is too dark',
  bright: 'The photo is too bright',
};
const reject = (problem: KycImageProblem) =>
  new AppError('VALIDATION_FAILED', MESSAGES[problem], { image: [problem] });

/**
 * Checks the decoded content (not the declared type), then re-encodes so only pixels are kept.
 * These are quality hints only: they say nothing about whether a document is genuine.
 */
export async function cleanIdentityImage(
  input: Uint8Array,
  use: keyof typeof MIN_EDGE,
): Promise<Buffer> {
  const source = sharp(input, { limitInputPixels: 40_000_000 });
  const meta = await source.metadata().catch(() => null);
  if (!meta || !['jpeg', 'png', 'webp'].includes(meta.format ?? '')) throw reject('type');
  if (Math.min(meta.width, meta.height) < MIN_EDGE[use]) throw reject('small');

  const output = await source
    .rotate()
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer()
    .catch(() => {
      throw reject('type');
    });

  // One working size, so the thresholds do not depend on the camera's resolution.
  const grey = await sharp(output).resize(800, 800, { fit: 'inside' }).greyscale().png().toBuffer();
  const brightness = (await sharp(grey).stats()).channels[0]!.mean;
  if (brightness < BRIGHTNESS.min) throw reject('dark');
  if (brightness > BRIGHTNESS.max) throw reject('bright');
  const edges = await sharp(grey)
    .convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0], offset: 128 })
    .png()
    .toBuffer();
  if ((await sharp(edges).stats()).channels[0]!.stdev < MIN_SHARPNESS) throw reject('blurry');
  return output;
}

/** AES-256-GCM. The context binds a ciphertext to one session and document kind. */
export function imageCipher(secret: string) {
  const key = createHash('sha256').update(`mogzit:kyc-image:${secret}`).digest();
  return {
    seal(data: Uint8Array, context: string): Buffer {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(context));
      const body = Buffer.concat([cipher.update(data), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]);
    },
    open(data: Uint8Array, context: string): Buffer {
      const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12), {
        authTagLength: 16,
      })
        .setAAD(Buffer.from(context))
        .setAuthTag(data.subarray(12, 28));
      return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
    },
  };
}
