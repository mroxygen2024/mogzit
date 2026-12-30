import type { ReactNode } from 'react';

const tones = {
  success: ['bg-soft text-primary', '✓'],
  pending: ['bg-accent text-ink', '…'],
  danger: ['bg-surface text-danger border border-danger', '!'],
  neutral: ['bg-surface text-muted border border-line', '•'],
} as const;

/** Status is always conveyed by text and a symbol, never colour alone. */
export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  const [classes, symbol] = tones[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${classes}`}
    >
      <span aria-hidden="true">{symbol}</span>
      {children}
    </span>
  );
}
