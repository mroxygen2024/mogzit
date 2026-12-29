import { describe, expect, it } from 'vitest';
import {
  bookingTransitions,
  canTransition,
  moneySchema,
  paginationQuerySchema,
  paymentTransitions,
} from './index.js';

describe('contracts', () => {
  it('accepts decimal strings and rejects negative or over-precise money', () => {
    expect(moneySchema.safeParse('650.00').success).toBe(true);
    for (const bad of ['-1', '1.234', '01', 650]) {
      expect(moneySchema.safeParse(bad).success).toBe(false);
    }
  });

  it('defaults and bounds pagination', () => {
    expect(paginationQuerySchema.parse({}).limit).toBe(20);
    expect(paginationQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
  });

  it('rejects transitions outside the SRS state machines', () => {
    expect(canTransition(bookingTransitions, 'CONFIRMED', 'COMPLETED')).toBe(false);
    expect(canTransition(paymentTransitions, 'REJECTED', 'PROVIDER_VERIFIED')).toBe(false);
  });
});
