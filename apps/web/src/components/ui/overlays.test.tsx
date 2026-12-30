import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, DropdownMenu, ToastProvider, useToast } from '.';

const items = [
  { label: 'Edit', onSelect: vi.fn() },
  { label: 'Archive', onSelect: vi.fn() },
  { label: 'Delete', onSelect: vi.fn(), destructive: true },
];

function ToastDemo() {
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => toast('Saved')}>
        ok
      </button>
      <button type="button" onClick={() => toast('Failed', 'error')}>
        bad
      </button>
    </>
  );
}

afterEach(() => vi.useRealTimers());

describe('dropdown menu', () => {
  it('is fully keyboard operable and returns focus', async () => {
    const user = userEvent.setup();
    render(<DropdownMenu trigger="Actions" items={items} />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(items[1]!.onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.keyboard('{ArrowUp}{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on an outside press', async () => {
    render(<DropdownMenu trigger="Actions" items={items} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await userEvent.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('confirm dialog', () => {
  const props = {
    title: 'Remove item?',
    description: 'This cannot be undone.',
    confirmLabel: 'Remove',
  };

  it('is named and described, and reports each choice', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog open {...props} onConfirm={onConfirm} onCancel={onCancel} />);
    const dialog = screen.getByRole('dialog', { name: 'Remove item?' });
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('blocks both choices while working', () => {
    render(<ConfirmDialog open loading {...props} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
});

describe('toasts', () => {
  it('expires success messages but keeps errors until dismissed', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastDemo />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ok' }));
    fireEvent.click(screen.getByRole('button', { name: 'bad' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    expect(screen.getByRole('alert')).toHaveTextContent('Failed');
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
  });
});
