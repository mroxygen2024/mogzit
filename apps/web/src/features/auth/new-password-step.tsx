import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema, type ResetPasswordInput } from '@mogzit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Checkbox, Form, FormError, TextField } from '../../components/ui';
import { useT } from '../../i18n';
import { api, ApiError } from '../../lib/api';
import { errorKey } from './error-message';

interface Props {
  resetToken: string;
  /** Lets a password manager file the new password under the right account. */
  phone: string;
  onDone: () => void;
  onRestart: () => void;
}

export function NewPasswordStep({ resetToken, phone, onDone, onRestart }: Props) {
  const t = useT();
  const [show, setShow] = useState(false);
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: { resetToken, password: '', confirmPassword: '' },
  });
  useEffect(() => setFocus('password'), [setFocus]);
  const submit = useMutation({
    mutationFn: (input: ResetPasswordInput) =>
      api('/auth/password/reset', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: onDone,
  });

  const code = submit.error instanceof ApiError ? submit.error.code : null;
  const rejected = submit.error instanceof ApiError ? submit.error.fieldErrors : {};
  // The token is spent or out of time: only a new code helps.
  const spent = code === 'NOT_FOUND';

  return (
    <Form onSubmit={handleSubmit((input) => submit.mutate(input))}>
      <input
        type="text"
        autoComplete="username"
        value={phone}
        readOnly
        hidden
        data-testid="username"
      />
      <TextField
        label={t('auth.recover.password.label')}
        hint={t('auth.password.hint')}
        type={show ? 'text' : 'password'}
        autoComplete="new-password"
        error={errors.password || rejected.password ? t('auth.error.password') : undefined}
        {...register('password', { deps: 'confirmPassword' })}
      />
      <TextField
        label={t('auth.recover.confirm.label')}
        type={show ? 'text' : 'password'}
        autoComplete="new-password"
        error={
          errors.confirmPassword || rejected.confirmPassword
            ? t('auth.recover.confirm.error')
            : undefined
        }
        {...register('confirmPassword')}
      />
      <Checkbox
        label={t('auth.password.show')}
        checked={show}
        onChange={(event) => setShow(event.target.checked)}
      />
      <FormError>
        {submit.isError && !rejected.password && !rejected.confirmPassword
          ? t(spent ? 'auth.recover.expired' : errorKey(submit.error))
          : null}
      </FormError>
      {spent ? (
        <Button onClick={onRestart}>{t('auth.recover.restart')}</Button>
      ) : (
        <Button type="submit" loading={submit.isPending}>
          {t('auth.recover.save')}
        </Button>
      )}
    </Form>
  );
}
