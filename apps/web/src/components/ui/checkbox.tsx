import type { ComponentProps } from 'react';

export function Checkbox({ label, ...props }: { label: string } & ComponentProps<'input'>) {
  return (
    <label className="flex min-h-11 items-center gap-3 has-disabled:opacity-60">
      <input {...props} type="checkbox" className="accent-primary size-6 shrink-0" />
      {label}
    </label>
  );
}
