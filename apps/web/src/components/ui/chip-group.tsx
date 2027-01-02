import { useId } from 'react';

interface Props<T extends string> {
  legend: string;
  hint?: string;
  error?: string;
  options: readonly { value: T; label: string }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
}

/** Multiple choice as chips. Each chip is a native checkbox, so keyboard and screen readers work. */
export function ChipGroup<T extends string>({
  legend,
  hint,
  error,
  options,
  value,
  onChange,
}: Props<T>) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <fieldset className="min-w-0" aria-describedby={describedBy || undefined}>
      <legend className="font-medium">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="text-muted text-sm">
          {hint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="border-control bg-surface has-checked:border-primary has-checked:bg-soft has-checked:text-primary has-focus-visible:outline-primary inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="checkbox"
              className="peer sr-only"
              checked={value.includes(option.value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...value, option.value]
                    : value.filter((v) => v !== option.value),
                )
              }
            />
            {/* Selection is shown by a mark as well as colour. */}
            <span aria-hidden="true" className="hidden peer-checked:inline">
              ✓
            </span>
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-danger mt-1 text-sm">
          {error}
        </p>
      )}
    </fieldset>
  );
}
