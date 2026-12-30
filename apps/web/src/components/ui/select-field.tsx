import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { controlClasses, Field, type FieldProps } from './field';

/** A native select: keyboard, screen reader and mobile picker support come with it. */
export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  children,
  ...props
}: FieldProps & ComponentProps<'select'>) {
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      {(control) => (
        <select {...props} {...control} className={cn(controlClasses, className)}>
          {children}
        </select>
      )}
    </Field>
  );
}
