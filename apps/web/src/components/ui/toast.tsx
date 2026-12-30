import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useT } from '../../i18n';
import { ToastContext, type ShowToast, type ToastTone } from './toast-context';

type Toast = { id: number; message: string; tone: ToastTone };

const DISMISS_AFTER_MS = 6000;
const tones = {
  success: ['border-primary', '✓'],
  info: ['border-control', 'i'],
  error: ['border-danger text-danger', '!'],
} as const;

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const t = useT();
  const [paused, setPaused] = useState(false);
  const [classes, symbol] = tones[toast.tone];

  // Errors stay until dismissed; the timer stops while the toast is being read (WCAG 2.2.1).
  useEffect(() => {
    if (paused || toast.tone === 'error') return;
    const timer = setTimeout(() => onDismiss(toast.id), DISMISS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [paused, toast, onDismiss]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        'bg-surface rounded-control shadow-overlay animate-enter pointer-events-auto flex w-full max-w-sm items-center gap-3 border-l-4 py-1 pr-1 pl-3',
        classes,
      )}
    >
      <span aria-hidden="true" className="font-bold">
        {symbol}
      </span>
      <p className="min-w-0 flex-1 py-2 break-words">{toast.message}</p>
      <button
        type="button"
        aria-label={t('action.dismiss')}
        onClick={() => onDismiss(toast.id)}
        className="text-ink hover:bg-subtle rounded-control size-11 shrink-0 text-2xl"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const show = useCallback<ShowToast>((message, tone = 'success') => {
    const toast = { id: ++nextId.current, message, tone };
    // Keep the screen uncluttered: at most three at once.
    setToasts((current) => [...current.slice(-2), toast]);
  }, []);
  const dismiss = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );

  const region = (role: 'status' | 'alert', items: Toast[]) => (
    // Always rendered, so screen readers announce what is added to it.
    <div role={role} className="flex w-full flex-col items-center gap-2 md:items-end">
      {items.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </div>
  );

  return (
    <ToastContext value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex flex-col gap-2 md:bottom-4">
        {region(
          'status',
          toasts.filter((toast) => toast.tone !== 'error'),
        )}
        {region(
          'alert',
          toasts.filter((toast) => toast.tone === 'error'),
        )}
      </div>
    </ToastContext>
  );
}
