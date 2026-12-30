import { useId, type ComponentProps } from 'react';

interface Props extends Omit<ComponentProps<'input'>, 'type' | 'value'> {
  legend: string;
  options: readonly { value: string; label: string; description?: string }[];
  error?: string;
}

/** Extra props (name, onChange, ref from React Hook Form's register) go to every radio. */
export function RadioGroup({ legend, options, error, ...props }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <fieldset
      className="flex min-w-0 flex-col gap-2"
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="mb-2 font-medium">{legend}</legend>
      {options.map(({ value, label, description }) => (
        <label
          key={value}
          className="border-control bg-surface has-checked:border-primary has-checked:bg-soft rounded-control flex min-h-11 items-center gap-3 border px-3 py-2 transition-colors has-disabled:opacity-60"
        >
          <input
            {...props}
            type="radio"
            value={value}
            // Keeps the accessible name short; the description is announced after it.
            aria-labelledby={description ? `${id}-${value}` : undefined}
            aria-describedby={description ? `${id}-${value}-description` : undefined}
            className="accent-primary size-6 shrink-0"
          />
          <span className="min-w-0">
            <span id={`${id}-${value}`} className="block">
              {label}
            </span>
            {description && (
              <span id={`${id}-${value}-description`} className="text-muted block text-sm">
                {description}
              </span>
            )}
          </span>
        </label>
      ))}
      {error && (
        <p id={errorId} className="text-danger text-sm">
          {error}
        </p>
      )}
    </fieldset>
  );
}
