import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@mogzit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button, Card, Checkbox, Form, FormError, TextField } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';
import { errorKey } from './error-message';
import { loadPending, savePending, toPending } from './pending-signup';
import { signIn } from './session';

function failureKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.code === 'UNAUTHENTICATED') return 'auth.signin.invalid';
    if (error.code === 'FORBIDDEN') return 'auth.signin.unavailable';
    if (error.code === 'RATE_LIMITED') return 'auth.signin.locked';
  }
  return errorKey(error);
}

export function SignInPage() {
  const t = useT();
  const navigate = useNavigate();
  const interrupted = Boolean((useLocation().state as { from?: string } | null)?.from);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const submit = useMutation({
    mutationFn: signIn,
    onSuccess: (result) => {
      // A successful sign-in is redirected by the GuestOnly guard.
      if (result.status !== 'verification_required') return;
      savePending(toPending(result.challenge));
      void navigate('/register/verify');
    },
  });

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('auth.signin.title')}</h1>
      {interrupted && <p className="text-muted">{t('auth.signin.required')}</p>}
      <Card>
        <Form onSubmit={handleSubmit((input) => submit.mutate(input))}>
          <TextField
            label={t('auth.phone.label')}
            type="tel"
            autoComplete="username"
            error={errors.phone ? t('auth.error.phone') : undefined}
            {...register('phone')}
          />
          <TextField
            label={t('auth.password.label')}
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            error={errors.password ? t('auth.signin.password') : undefined}
            {...register('password')}
          />
          <Checkbox
            label={t('auth.password.show')}
            checked={showPassword}
            onChange={(event) => setShowPassword(event.target.checked)}
          />
          <Link
            to="/forgot-password"
            className="text-primary inline-flex min-h-11 items-center self-start underline"
          >
            {t('auth.recover.link')}
          </Link>
          <FormError>{submit.isError ? t(failureKey(submit.error)) : null}</FormError>
          <Button type="submit" loading={submit.isPending}>
            {t('nav.signIn')}
          </Button>
        </Form>
      </Card>
      <p className="flex flex-wrap justify-center gap-x-4">
        {loadPending() && (
          <Link
            to="/register/verify"
            className="text-primary inline-flex min-h-11 items-center underline"
          >
            {t('auth.resume')}
          </Link>
        )}
        <Link to="/register" className="text-primary inline-flex min-h-11 items-center underline">
          {t('auth.signup.link')}
        </Link>
      </p>
    </div>
  );
}
