import { z } from 'zod';

// Only VITE_* variables reach the browser. Never put secrets here.
export const env = z
  .object({
    VITE_API_URL: z.string().default('/api/v1'),
    VITE_SYNTHETIC_MODE: z.enum(['true', 'false']).default('true'),
  })
  .parse(import.meta.env);
