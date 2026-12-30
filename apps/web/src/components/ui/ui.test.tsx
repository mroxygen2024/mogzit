import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Avatar, Button, RadioGroup, SelectField, TextAreaField, TextField } from '.';

describe('form fields', () => {
  it('links field errors to the input', () => {
    render(<TextField label="Phone" hint="Ethiopian number" error="Required" />);
    const input = screen.getByRole('textbox', { name: 'Phone' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Ethiopian number Required');
  });

  it('labels select and text area controls', () => {
    render(
      <>
        <SelectField label="City">
          <option>Adama</option>
        </SelectField>
        <TextAreaField label="Notes" error="Too long" />
      </>,
    );
    expect(screen.getByRole('combobox', { name: 'City' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAccessibleDescription('Too long');
  });

  it('groups radios under a legend with its error', async () => {
    const onChange = vi.fn();
    render(
      <RadioGroup
        legend="Role"
        name="role"
        error="Choose one"
        onChange={onChange}
        options={[{ value: 'a', label: 'Option A' }]}
      />,
    );
    expect(screen.getByRole('group', { name: 'Role' })).toHaveAccessibleDescription('Choose one');
    await userEvent.click(screen.getByRole('radio', { name: 'Option A' }));
    expect(onChange).toHaveBeenCalled();
  });
});

describe('button and avatar', () => {
  it('disables a loading button but keeps its name', () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('falls back to initials when the picture fails', () => {
    render(<Avatar name="Synthetic Test Person" src="/missing.png" />);
    fireEvent.error(screen.getByRole('img', { name: 'Synthetic Test Person' }));
    expect(screen.getByRole('img', { name: 'Synthetic Test Person' })).toHaveTextContent('SP');
  });
});
