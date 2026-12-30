import { zodResolver } from '@hookform/resolvers/zod';
import {
  registerSchema,
  SELF_SERVICE_ROLES,
  type OtpChallengeResponse,
  type RegisterInput,
} from '@mogzit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Button, Checkbox, Form, FormError, RadioGroup, TextField } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { api, ApiError } from '../../lib/api';
import { errorKey } from './error-message';
import { loadDraft, saveDraft } from './signup-draft';

const FIELDS = ['role', 'name', 'phone', 'password', 'acceptTerms'] as const;
const NOTICES = [
  { to: '/terms', label: 'footer.terms' },
  { to: '/privacy', label: 'footer.privacy' },
] as const;

export function DetailsStep({ onSent }: { onSent: (challenge: OtpChallengeResponse) => void }) {
  const t = useT();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: loadDraft(),
  });
  useEffect(() => () => saveDraft(getValues()), [getValues]);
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
    <Form onSubmit={handleSubmit((input) => submit.mutate(input))}>
      <RadioGroup
        legend={t('auth.role.legend')}
        options={SELF_SERVICE_ROLES.map((role) => ({
          value: role,
          label: t(`auth.role.${role}`),
          description: t(`auth.role.${role}.description`),
        }))}
        error={message('role')}
        {...register('role')}
      />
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
      <Checkbox
        label={t('auth.password.show')}
        checked={showPassword}
        onChange={(event) => setShowPassword(event.target.checked)}
      />
      <div>
        <Checkbox
          label={t('auth.terms.label')}
          error={message('acceptTerms')}
          {...register('acceptTerms')}
        />
        <p className="text-muted flex flex-wrap items-center gap-x-3 text-sm">
          {t('auth.terms.read')}
          {NOTICES.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className="text-primary inline-flex min-h-11 items-center underline"
            >
              {t(label)}
            </Link>
          ))}
        </p>
      </div>
      <FormError>
        {submit.isError && !hasRejectedField ? t(errorKey(submit.error)) : null}
      </FormError>
      <Button type="submit" loading={submit.isPending}>
        {t('auth.continue')}
      </Button>
    </Form>
  );
}
