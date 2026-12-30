import { useT } from '../../i18n';
import { Button } from './button';
import { Dialog } from './dialog';
import { FormActions, FormError } from './form';

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
  loading?: boolean;
  error?: string;
}

/** For destructive or irreversible actions (SRS 9.3). Cancel receives focus first. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
  destructive,
  loading,
  error,
}: Props) {
  const t = useT();
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      busy={loading}
      hideClose
    >
      <FormError>{error}</FormError>
      {/* Cancel comes first in the DOM so the browser focuses the safe choice. */}
      <FormActions className="flex-col sm:flex-row">
        <Button variant="secondary" disabled={loading} onClick={onCancel}>
          {t('action.cancel')}
        </Button>
        <Button variant={destructive ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </FormActions>
    </Dialog>
  );
}
