import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Vertical page rhythm. Width and gutters come from the area layout. */
export function Page({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('flex flex-col gap-6', className)} />;
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-title font-bold break-words">{title}</h1>
        {description && <p className="text-muted mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** One column on phones, two on tablets, three on wide screens. */
export function CardGrid({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', className)} />;
}
