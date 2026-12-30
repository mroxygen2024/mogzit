import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { buttonClasses, type ButtonVariant } from './button-classes';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

interface Props {
  trigger: ReactNode;
  /** Accessible name, required when the trigger is an icon or avatar. */
  triggerLabel?: string;
  items: MenuItem[];
  variant?: ButtonVariant;
  /** Which trigger edge the menu lines up with. */
  align?: 'start' | 'end';
}

/** Menu button pattern: arrows, Home and End move; Escape and Tab close. */
export function DropdownMenu({
  trigger,
  triggerLabel,
  items,
  variant = 'secondary',
  align = 'end',
}: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // Index of the item to focus on open, or null while closed.
  const [openAt, setOpenAt] = useState<number | null>(null);
  const open = openAt !== null;

  const entries = () =>
    Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? []);
  const focusAt = (index: number) => {
    const all = entries();
    all.at(index % all.length)?.focus();
  };
  const close = () => {
    setOpenAt(null);
    button.current?.focus();
  };

  useEffect(() => {
    if (openAt === null) return;
    // -1 means the last item.
    const all = menu.current!.querySelectorAll<HTMLButtonElement>('[role=menuitem]');
    all[openAt === -1 ? all.length - 1 : openAt]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpenAt(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openAt]);

  const onTriggerKey = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setOpenAt(event.key === 'ArrowDown' ? 0 : -1);
  };

  const onMenuKey = (event: KeyboardEvent) => {
    const current = entries().indexOf(document.activeElement as HTMLButtonElement);
    const target = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: -1 }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      focusAt(target);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      // Focus returns to the trigger first, so Tab continues from there.
      close();
    }
  };

  return (
    <div ref={root} className="relative inline-block">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={triggerLabel}
        onClick={() => setOpenAt(open ? null : 0)}
        onKeyDown={onTriggerKey}
        className={buttonClasses(variant)}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          tabIndex={-1}
          aria-label={triggerLabel}
          onKeyDown={onMenuKey}
          className={cn(
            'border-line bg-surface rounded-control shadow-overlay animate-enter absolute top-full z-30 mt-1 w-max max-w-[min(16rem,calc(100vw-2rem))] min-w-40 border p-1',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                close();
                item.onSelect();
              }}
              className={cn(
                'hover:bg-subtle focus:bg-subtle flex min-h-11 w-full items-center rounded-lg px-3 text-left',
                item.destructive && 'text-danger',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
