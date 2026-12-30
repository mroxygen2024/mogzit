import { useId, type ComponentProps } from 'react';

type Props = { label: string; error?: string } & ComponentProps<'input'>;

export function Checkbox({ label, error, ...props }: Props) {
  const errorId = `${useId()}-error`;
  return (
    <div className="flex flex-col">
      <label className="flex min-h-11 items-center gap-3 has-disabled:opacity-60">
        <input
          {...props}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="accent-primary size-6 shrink-0"
        />
        {label}
      </label>
      {error && (
        <p id={errorId} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
