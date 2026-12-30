import { zodResolver } from '@hookform/resolvers/zod';
import {
  OTP_LENGTH,
  otpVerifySchema,
  type OtpChallengeResponse,
  type OtpVerifyInput,
} from '@mogzit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, TextField } from '../../components/ui';
import { useT } from '../../i18n';
import { api, ApiError } from '../../lib/api';
import { errorKey } from './error-message';
import type { PendingSignup } from './pending-signup';

interface Props {
  pending: PendingSignup;
  onResent: (challenge: OtpChallengeResponse) => void;
  onVerified: () => void;
  onRestart: () => void;
}

/** Accepts a pasted "123 456" or "123-456". */
const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, OTP_LENGTH);

function useSecondsUntil(time: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((time - now) / 1000));
}

export function CodeStep({ pending, onResent, onVerified, onRestart }: Props) {
  const t = useT();
  const wait = useSecondsUntil(pending.resendAt);
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<OtpVerifyInput>({
    resolver: zodResolver(otpVerifySchema),
    defaultValues: { challengeId: pending.challengeId, code: '' },
  });
  // Moves keyboard and screen-reader users to the new step.
  useEffect(() => setFocus('code'), [setFocus]);
  const codeField = register('code');
  const post = <T,>(path: string, body: object) =>
    api<T>(path, { method: 'POST', body: JSON.stringify(body) });
  const verify = useMutation({
    mutationFn: (input: OtpVerifyInput) => post('/auth/otp/verify', input),
    onSuccess: onVerified,
  });
  const resend = useMutation({
    mutationFn: () =>
      post<OtpChallengeResponse>('/auth/otp/resend', { challengeId: pending.challengeId }),
    onMutate: () => verify.reset(),
    onSuccess: ({ data }) => {
      reset();
      onResent(data);
    },
  });

  const wrongCode = verify.error instanceof ApiError && verify.error.code === 'VALIDATION_FAILED';
  const failure = resend.error ?? (wrongCode ? null : verify.error);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((input) => verify.mutate(input))}
    >
      <div className="flex flex-col gap-1">
        <p className="font-medium">{t('auth.code.sent')}</p>
        <p className="flex flex-wrap items-center gap-x-3">
          <span dir="ltr">{pending.maskedPhone}</span>
          <button type="button" className="text-primary min-h-11 underline" onClick={onRestart}>
            {t('auth.changeNumber')}
          </button>
        </p>
        <p className="text-muted text-sm">{t('auth.code.help')}</p>
      </div>
      <TextField
        label={t('auth.code.label')}
        inputMode="numeric"
        autoComplete="one-time-code"
        error={errors.code || wrongCode ? t('auth.error.code') : undefined}
        {...codeField}
        onChange={(event) => {
          event.target.value = digitsOnly(event.target.value);
          void codeField.onChange(event);
        }}
      />
      {failure && (
        <p role="alert" className="text-danger">
          {t(errorKey(failure))}
        </p>
      )}
      {resend.isSuccess && <p role="status">{t('auth.resent')}</p>}
      <Button type="submit" loading={verify.isPending}>
        {t('auth.verify')}
      </Button>
      <Button
        variant="secondary"
        disabled={wait > 0}
        loading={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {t('auth.resend')}
      </Button>
      {wait > 0 && (
        <p className="text-muted text-sm">
          {t('auth.resendIn')} {wait}
        </p>
      )}
    </form>
  );
}
