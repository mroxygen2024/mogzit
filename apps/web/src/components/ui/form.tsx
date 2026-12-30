import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Consistent vertical rhythm. Validation is left to the Zod resolver, not the browser. */
export function Form({ className, ...props }: ComponentProps<'form'>) {
  return <form noValidate {...props} className={cn('flex flex-col gap-4', className)} />;
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="bg-danger-soft text-danger rounded-control px-3 py-2">
      {children}
    </p>
  );
}

export function FormActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      // Never reversed: what is seen must match the focus order.
      className={cn('flex flex-col gap-2 sm:flex-row sm:justify-end', className)}
    />
  );
}
