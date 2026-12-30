import type { ReactNode } from 'react';
import { useT } from '../../i18n';
import { cn } from '../../lib/cn';
import { Button } from './button';
import { Card } from './card';

const bar = 'bg-line animate-pulse rounded';

function Loading({ className, children }: { className?: string; children: ReactNode }) {
  const t = useT();
  return (
    <div role="status" className={className}>
      <span className="sr-only">{t('state.loading')}</span>
      {children}
    </div>
  );
}

const lineList = (lines: number) =>
  Array.from({ length: lines }, (_, i) => (
    <div key={i} className={cn(bar, 'h-4', i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full')} />
  ));

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return <Loading className="flex w-full flex-col gap-3">{lineList(lines)}</Loading>;
}

/** Same box as a Card with an avatar, so content does not jump when it arrives. */
export function SkeletonCard() {
  return (
    <Card>
      <Loading className="flex items-center gap-3">
        <div className={cn(bar, 'size-11 shrink-0 rounded-full')} />
        <div className="flex flex-1 flex-col gap-3">{lineList(2)}</div>
      </Loading>
    </Card>
  );
}

/** Placeholder for a page heading followed by its content. */
export function PageSkeleton() {
  return (
    <Loading className="flex flex-col gap-6">
      <div className={cn(bar, 'h-8 w-48 max-w-full')} />
      <div className="flex flex-col gap-3">{lineList(3)}</div>
    </Loading>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-2 py-12 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-2 py-12 text-center">
      <span
        aria-hidden="true"
        className="bg-danger-soft text-danger inline-flex size-11 items-center justify-center rounded-full text-lg font-bold"
      >
        !
      </span>
      <p>{message ?? t('state.error')}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t('action.retry')}
        </Button>
      )}
    </div>
  );
}
