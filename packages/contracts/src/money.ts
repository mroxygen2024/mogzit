import { z } from 'zod';

export const CURRENCY = 'ETB';

/** Decimal string that fits numeric(12,2). Never use floating point for money. */
export const moneySchema = z
  .string()
  .regex(/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/, 'Enter a non-negative amount with up to 2 decimals');
