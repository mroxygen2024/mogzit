import { useId, type InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

/** Works with React Hook Form: <TextField {...register('name')} />. */
export function TextField({ label, hint, error, id, ...props }: Props) {
  const generated = useId();
  const inputId = id ?? generated;
  const describedBy = [hint && `${inputId}-hint`, error && `${inputId}-error`]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${inputId}-hint`} className="text-muted text-sm">
          {hint}
        </p>
      )}
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="border-control bg-surface aria-invalid:border-danger min-h-11 rounded-xl border px-3"
      />
      {error && (
        <p id={`${inputId}-error`} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
