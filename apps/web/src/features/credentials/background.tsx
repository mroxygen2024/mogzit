import { zodResolver } from '@hookform/resolvers/zod';
import {
  experienceSchema,
  MAX_EXPERIENCES,
  MAX_REFERENCES,
  referenceSchema,
  type Credential,
  type Experience,
  type ExperienceInput,
  type ReferenceInput,
} from '@mogzit/contracts';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Button,
  Card,
  CardHeader,
  Checkbox,
  Dialog,
  Form,
  FormActions,
  FormError,
  TextAreaField,
  TextField,
  useToast,
} from '../../components/ui';
import { useT } from '../../i18n';
import { useAddExperience, useSaveReference } from './api';
import { DeleteButton } from './delete-button';
import { Status } from './document-card';
import { credentialErrorKey } from './labels';

function ReferenceForm({ current, onDone }: { current?: Credential; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const save = useSaveReference(current?.id);
  const { register, handleSubmit, formState } = useForm<ReferenceInput>({
    resolver: zodResolver(referenceSchema),
    defaultValues: {
      name: current?.reference?.name ?? '',
      relationship: current?.reference?.relationship ?? '',
      contact: '',
    },
  });
  const { errors } = formState;
  return (
    <Form
      onSubmit={handleSubmit((input) =>
        save.mutate(input, {
          onSuccess: () => {
            toast(t('credential.saved'));
            onDone();
          },
        }),
      )}
    >
      <TextField
        label={t('credential.references.name')}
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label={t('credential.references.relationship')}
        error={errors.relationship?.message}
        {...register('relationship')}
      />
      <TextField
        label={t('credential.references.contact')}
        hint={t('credential.references.contact.hint')}
        autoComplete="off"
        error={errors.contact?.message}
        {...register('contact')}
      />
      <Checkbox
        label={t('credential.references.consent')}
        error={errors.consent?.message}
        {...register('consent')}
      />
      <FormError>{save.isError && t(credentialErrorKey(save.error))}</FormError>
      <FormActions>
        <Button type="submit" loading={save.isPending}>
          {t('credential.add')}
        </Button>
      </FormActions>
    </Form>
  );
}

export function References({ credentials }: { credentials: Credential[] }) {
  const t = useT();
  const [form, setForm] = useState<{ current?: Credential } | null>(null);
  const references = credentials.filter((c) => c.reference);
  return (
    <Card className="flex flex-col gap-3">
      <CardHeader
        title={t('credential.references')}
        action={<span className="text-sm font-medium">{t('credential.optional')}</span>}
      />
      <p className="text-muted">{t('credential.references.body')}</p>
      {references.length === 0 && <p>{t('credential.empty')}</p>}
      <ul className="flex flex-col gap-3">
        {references.map((credential) => (
          <li key={credential.id} className="border-line flex flex-col gap-2 border-b pb-3">
            <p className="break-words">
              <strong>{credential.reference!.name}</strong> · {credential.reference!.relationship}
            </p>
            <Status credential={credential} />
            {credential.status !== 'REVOKED' && (
              <div className="flex flex-wrap gap-2">
                {credential.status !== 'APPROVED' && (
                  <Button
                    variant="secondary"
                    aria-label={`${t('credential.edit')}: ${credential.reference!.name}`}
                    onClick={() => setForm({ current: credential })}
                  >
                    {t('credential.edit')}
                  </Button>
                )}
                <DeleteButton
                  kind="credentials"
                  id={credential.id}
                  name={credential.reference!.name}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      {references.length < MAX_REFERENCES && (
        <Button variant="secondary" className="self-start" onClick={() => setForm({})}>
          {t('credential.references.add')}
        </Button>
      )}
      <Dialog
        open={form !== null}
        onClose={() => setForm(null)}
        title={t(form?.current ? 'credential.edit' : 'credential.references.add')}
      >
        <ReferenceForm current={form?.current} onDone={() => setForm(null)} />
      </Dialog>
    </Card>
  );
}

function ExperienceForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const add = useAddExperience();
  const { register, handleSubmit, formState } = useForm<ExperienceInput>({
    resolver: zodResolver(experienceSchema),
    defaultValues: { title: '', place: '', startMonth: '', endMonth: null, duties: '' },
  });
  const { errors } = formState;
  return (
    <Form
      onSubmit={handleSubmit((input) =>
        add.mutate(input, {
          onSuccess: () => {
            toast(t('credential.saved'));
            onDone();
          },
        }),
      )}
    >
      <TextField
        label={t('credential.experience.title')}
        error={errors.title?.message}
        {...register('title')}
      />
      <TextField
        label={t('credential.experience.place')}
        hint={t('credential.experience.place.hint')}
        error={errors.place?.message}
        {...register('place')}
      />
      <TextField
        label={t('credential.experience.start')}
        hint={t('credential.experience.month.hint')}
        type="month"
        error={errors.startMonth?.message}
        {...register('startMonth')}
      />
      <TextField
        label={t('credential.experience.end')}
        hint={t('credential.experience.end.hint')}
        type="month"
        error={errors.endMonth?.message}
        {...register('endMonth', { setValueAs: (value: string | null) => value || null })}
      />
      <TextAreaField
        label={t('credential.experience.duties')}
        maxLength={500}
        error={errors.duties?.message}
        {...register('duties')}
      />
      <FormError>{add.isError && t(credentialErrorKey(add.error))}</FormError>
      <FormActions>
        <Button type="submit" loading={add.isPending}>
          {t('credential.add')}
        </Button>
      </FormActions>
    </Form>
  );
}

export function ExperienceList({ items }: { items: Experience[] }) {
  const t = useT();
  return items.map((item) => (
    <div key={item.id} className="min-w-0">
      <p className="break-words">
        <strong>{item.title}</strong> · {item.place}
      </p>
      <p className="text-muted text-sm">
        {item.startMonth} – {item.endMonth ?? t('credential.experience.now')}
      </p>
      {item.duties && <p className="break-words whitespace-pre-line">{item.duties}</p>}
    </div>
  ));
}

export function Experiences({ items }: { items: Experience[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <CardHeader
        title={t('credential.experience')}
        action={<span className="text-sm font-medium">{t('credential.optional')}</span>}
      />
      <p className="text-muted">{t('credential.experience.body')}</p>
      {items.length === 0 && <p>{t('credential.empty')}</p>}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id} className="border-line flex flex-col items-start gap-2 border-b pb-3">
            <ExperienceList items={[item]} />
            <DeleteButton kind="experiences" id={item.id} name={item.title} />
          </li>
        ))}
      </ul>
      {items.length < MAX_EXPERIENCES && (
        <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
          {t('credential.experience.add')}
        </Button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={t('credential.experience.add')}>
        <ExperienceForm onDone={() => setOpen(false)} />
      </Dialog>
    </Card>
  );
}
