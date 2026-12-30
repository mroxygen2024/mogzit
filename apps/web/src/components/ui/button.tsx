import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { buttonClasses, type ButtonVariant } from './button-classes';
import { Spinner } from './spinner';

interface Props extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  /** Disables the button to prevent duplicate submissions. */
  loading?: boolean;
}

export function Button({ variant, loading, disabled, className, children, ...props }: Props) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses(variant), className)}
    >
      {/* The label keeps its space while loading, so the button does not change size. */}
      <span className={cn('inline-flex items-center gap-2', loading && 'opacity-0')}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      )}
    </button>
  );
}
