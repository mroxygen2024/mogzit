import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useT } from '../../i18n';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Blocks Escape and the close button, for example while a request is in flight. */
  busy?: boolean;
  hideClose?: boolean;
}

/** Native modal dialog: the browser traps focus, closes on Escape and restores focus. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  busy,
  hideClose,
}: DialogProps) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(event) => busy && event.preventDefault()}
      onClose={() => open && onClose()}
      className="bg-surface text-ink rounded-card shadow-overlay open:animate-enter backdrop:bg-ink/50 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg p-5"
    >
      {open && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <h2 id={`${id}-title`} className="pt-2 text-lg font-semibold break-words">
              {title}
            </h2>
            {!hideClose && (
              <button
                type="button"
                aria-label={t('action.close')}
                disabled={busy}
                onClick={onClose}
                className="hover:bg-subtle rounded-control size-11 shrink-0 text-2xl"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
          {description && (
            <p id={`${id}-description`} className="text-muted">
              {description}
            </p>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}
