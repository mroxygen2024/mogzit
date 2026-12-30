import { useState, type ReactNode } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardGrid,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  Dialog,
  DropdownMenu,
  EmptyState,
  ErrorState,
  Form,
  FormActions,
  FormError,
  Page,
  PageHeader,
  PageSkeleton,
  RadioGroup,
  SelectField,
  Skeleton,
  SkeletonCard,
  TextAreaField,
  TextField,
  useToast,
} from '../components/ui';

// Development only: the router leaves this out of production builds, so its
// strings are deliberately not in the translation catalog.

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="flex flex-col gap-4">{children}</div>
    </Card>
  );
}

const row = 'flex flex-wrap items-center gap-2';

export function Showcase() {
  const toast = useToast();
  const [open, setOpen] = useState<'dialog' | 'confirm' | null>(null);
  const close = () => setOpen(null);
  return (
    <Page>
      <PageHeader title="Component showcase" description="Synthetic content, development only." />

      <Section title="Buttons">
        <div className={row}>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Badges and avatars">
        <div className={row}>
          <Badge tone="success">Verified</Badge>
          <Badge tone="pending">Pending</Badge>
          <Badge tone="danger">Rejected</Badge>
          <Badge>Draft</Badge>
        </div>
        <div className={row}>
          <Avatar name="Synthetic Person" size="sm" />
          <Avatar name="Example Caregiver" />
          <Avatar name="Test" size="lg" />
        </div>
      </Section>

      <Section title="Form">
        <Form onSubmit={(event) => event.preventDefault()}>
          <FormError>Check the highlighted fields.</FormError>
          <TextField label="Name" hint="As you want it shown" autoComplete="off" />
          <TextField label="Email" error="Enter a valid email address." defaultValue="nobody" />
          <SelectField label="City">
            <option>Adama</option>
            <option>Addis Ababa</option>
          </SelectField>
          <TextAreaField label="Notes" />
          <RadioGroup
            legend="Schedule"
            name="schedule"
            options={[
              { value: 'day', label: 'Daytime' },
              { value: 'evening', label: 'Evening' },
            ]}
          />
          <Checkbox label="Send me reminders" />
          <TextField label="Disabled field" disabled />
          <FormActions>
            <Button variant="secondary">Reset</Button>
            <Button type="submit">Save</Button>
          </FormActions>
        </Form>
      </Section>

      <Section title="Overlays">
        <div className={row}>
          <Button variant="secondary" onClick={() => setOpen('dialog')}>
            Open dialog
          </Button>
          <Button variant="secondary" onClick={() => setOpen('confirm')}>
            Delete draft
          </Button>
          <DropdownMenu
            trigger="Actions"
            align="start"
            items={[
              { label: 'Edit', onSelect: () => toast('Edit selected', 'info') },
              { label: 'Delete', onSelect: () => setOpen('confirm'), destructive: true },
            ]}
          />
        </div>
        <div className={row}>
          <Button onClick={() => toast('Changes saved')}>Success toast</Button>
          <Button variant="secondary" onClick={() => toast('Could not save', 'error')}>
            Error toast
          </Button>
        </div>
        <Dialog
          open={open === 'dialog'}
          onClose={close}
          title="Example dialog"
          description="Press Escape or the close button to leave."
        >
          <TextField label="Nickname" />
          <FormActions>
            <Button onClick={close}>Done</Button>
          </FormActions>
        </Dialog>
        <ConfirmDialog
          open={open === 'confirm'}
          title="Delete draft?"
          description="This cannot be undone."
          confirmLabel="Delete"
          destructive
          onCancel={close}
          onConfirm={() => {
            close();
            toast('Draft deleted');
          }}
        />
      </Section>

      <h2 className="text-lg font-semibold">Loading</h2>
      <CardGrid>
        <SkeletonCard />
        <SkeletonCard />
        <Card>
          <Skeleton />
        </Card>
      </CardGrid>
      <PageSkeleton />

      <Section title="Empty and error">
        <EmptyState title="Nothing here yet">
          <Button variant="secondary">Add one</Button>
        </EmptyState>
        <ErrorState onRetry={() => toast('Retrying', 'info')} />
      </Section>
    </Page>
  );
}
