import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { controlClasses, Field, type FieldProps } from './field';

/** Works with React Hook Form: <TextField {...register('name')} />. */
export function TextField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: FieldProps & ComponentProps<'input'>) {
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      {(control) => <input {...props} {...control} className={cn(controlClasses, className)} />}
    </Field>
  );
}
