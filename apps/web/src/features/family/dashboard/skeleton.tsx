import { Card } from '../../../components/ui';
import { useT } from '../../../i18n';
import { cn } from '../../../lib/cn';

const bar = 'bg-line h-4 animate-pulse rounded';

function Block({ className }: { className?: string }) {
  return (
    <Card className={cn('flex flex-col gap-3 p-5', className)}>
      <div className={cn(bar, 'h-5 w-1/3')} />
      <div className={bar} />
      <div className={cn(bar, 'w-2/3')} />
    </Card>
  );
}

/** Mirrors the loaded layout and announces loading once. */
export function DashboardSkeleton() {
  const t = useT();
  return (
    <div role="status" className="flex flex-col gap-8">
      <span className="sr-only">{t('state.loading')}</span>
      <Block className="min-h-36" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Block />
        <Block />
      </div>
      <Block />
    </div>
  );
}
