import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { controlClasses, Field, type FieldProps } from './field';

export function TextAreaField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: FieldProps & ComponentProps<'textarea'>) {
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      {(control) => (
        <textarea
          rows={4}
          {...props}
          {...control}
          className={cn(controlClasses, 'py-2', className)}
        />
      )}
    </Field>
  );
}
