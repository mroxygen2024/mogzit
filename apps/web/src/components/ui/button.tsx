import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { buttonClasses, type ButtonVariant } from './button-classes';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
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
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
