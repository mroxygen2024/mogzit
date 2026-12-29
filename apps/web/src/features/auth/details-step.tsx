import { zodResolver } from '@hookform/resolvers/zod';
import {
  registerSchema,
  SELF_SERVICE_ROLES,
  type OtpChallengeResponse,
  type RegisterInput,
} from '@mogzit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, TextField } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { api, ApiError } from '../../lib/api';
import { errorKey } from './error-message';

const FIELDS = ['role', 'name', 'phone', 'password'] as const;

export function DetailsStep({ onSent }: { onSent: (challenge: OtpChallengeResponse) => void }) {
  const t = useT();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });
  const submit = useMutation({
    mutationFn: (input: RegisterInput) =>
      api<OtpChallengeResponse>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: ({ data }) => onSent(data),
  });

  const rejected = submit.error instanceof ApiError ? submit.error.fieldErrors : {};
  const message = (field: (typeof FIELDS)[number]) =>
    errors[field] || rejected[field] ? t(`auth.error.${field}` satisfies MessageKey) : undefined;
  const hasRejectedField = FIELDS.some((field) => rejected[field]);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((input) => submit.mutate(input))}
    >
      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={message('role') ? 'role-error' : undefined}
      >
        <legend className="mb-2 font-medium">{t('auth.role.legend')}</legend>
        {SELF_SERVICE_ROLES.map((role) => (
          <label
            key={role}
            className="border-control bg-surface has-checked:border-primary has-checked:bg-soft flex min-h-11 items-center gap-3 rounded-xl border px-3"
          >
            <input type="radio" value={role} className="size-5" {...register('role')} />
            {t(`auth.role.${role}`)}
          </label>
        ))}
        {message('role') && (
          <p id="role-error" className="text-danger text-sm">
            {message('role')}
          </p>
        )}
      </fieldset>
      <TextField
        label={t('auth.name.label')}
        autoComplete="name"
        error={message('name')}
        {...register('name')}
      />
      <TextField
        label={t('auth.phone.label')}
        hint={t('auth.phone.hint')}
        type="tel"
        autoComplete="tel"
        error={message('phone')}
        {...register('phone')}
      />
      <TextField
        label={t('auth.password.label')}
        hint={t('auth.password.hint')}
        type={showPassword ? 'text' : 'password'}
        autoComplete="new-password"
        error={message('password')}
        {...register('password')}
      />
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
        />
        {t('auth.password.show')}
      </label>
      {submit.isError && !hasRejectedField && (
        <p role="alert" className="text-danger">
          {t(errorKey(submit.error))}
        </p>
      )}
      <Button type="submit" loading={submit.isPending}>
        {t('auth.continue')}
      </Button>
    </form>
  );
}
