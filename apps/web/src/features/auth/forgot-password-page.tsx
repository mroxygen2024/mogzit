import { zodResolver } from '@hookform/resolvers/zod';
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
  type OtpChallengeResponse,
  type ResetAuthorization,
} from '@mogzit/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Button, buttonClasses, Card, Form, FormError, TextField } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { CodeStep } from './code-step';
import { errorKey } from './error-message';
import { NewPasswordStep } from './new-password-step';
import { recoveryPending, toPending, type PendingSignup } from './pending-signup';

const STEPS = ['auth.recover.step1', 'auth.recover.step2', 'auth.recover.step3'] as const;

function Progress({ step }: { step: number }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted">{t(STEPS[step]!)}</p>
      {/* The text above says the same, so the bar is decoration. */}
      <div aria-hidden className="flex gap-1">
        {STEPS.map((key, index) => (
          <span
            key={key}
            className={cn('h-1 flex-1 rounded-full', index <= step ? 'bg-primary' : 'bg-line')}
          />
        ))}
      </div>
    </div>
  );
}

function PhoneStep({
  onSent,
}: {
  onSent: (challenge: OtpChallengeResponse, phone: string) => void;
}) {
  const t = useT();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
  });
  const submit = useMutation({
    mutationFn: (input: ForgotPasswordInput) =>
      api<OtpChallengeResponse>('/auth/password/forgot', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: ({ data }, { phone }) => onSent(data, phone),
  });

  return (
    <Form onSubmit={handleSubmit((input) => submit.mutate(input))}>
      <TextField
        label={t('auth.phone.label')}
        hint={t('auth.recover.phone.hint')}
        type="tel"
        autoComplete="tel"
        error={errors.phone ? t('auth.error.phone') : undefined}
        {...register('phone')}
      />
      <FormError>{submit.isError ? t(errorKey(submit.error)) : null}</FormError>
      <Button type="submit" loading={submit.isPending}>
        {t('auth.continue')}
      </Button>
    </Form>
  );
}

function Done() {
  const t = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">
        {t('auth.recover.done.title')}
      </h1>
      <Card className="flex flex-col gap-4">
        <p>{t('auth.recover.done.body')}</p>
        <Link to="/sign-in" className={buttonClasses()}>
          {t('auth.done.cta')}
        </Link>
      </Card>
    </div>
  );
}

/** AUTH-04: phone, code, new password, done. */
export function ForgotPasswordPage() {
  const t = useT();
  const [pending, setPending] = useState(recoveryPending.load);
  const [phone, setPhone] = useState('');
  // Memory only: a reload here starts again with a new code.
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const update = (next: PendingSignup | null) => {
    recoveryPending.save(next);
    setPending(next);
  };
  const restart = () => {
    setResetToken(null);
    update(null);
  };

  if (done) return <Done />;
  const step = resetToken ? 2 : pending ? 1 : 0;

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('auth.recover.title')}</h1>
      <Progress step={step} />
      <Card>
        {resetToken ? (
          <NewPasswordStep
            resetToken={resetToken}
            phone={phone}
            onDone={() => {
              update(null);
              setResetToken(null);
              setDone(true);
            }}
            onRestart={restart}
          />
        ) : pending ? (
          <CodeStep<ResetAuthorization>
            key={pending.challengeId}
            pending={pending}
            paths={{ verify: '/auth/password/verify', resend: '/auth/password/resend' }}
            copy={{
              sent: 'auth.recover.code.sent',
              help: 'auth.recover.code.help',
              submit: 'auth.recover.code.submit',
              expired: 'auth.recover.expired' satisfies MessageKey,
            }}
            onResent={(challenge) => update(toPending(challenge))}
            onVerified={(result) => {
              recoveryPending.save(null);
              setResetToken(result.resetToken);
            }}
            onRestart={restart}
          />
        ) : (
          <PhoneStep
            onSent={(challenge, entered) => {
              setPhone(entered);
              update(toPending(challenge));
            }}
          />
        )}
      </Card>
      <p className="flex justify-center">
        <Link to="/sign-in" className="text-primary inline-flex min-h-11 items-center underline">
          {t('auth.recover.back')}
        </Link>
      </p>
    </div>
  );
}
