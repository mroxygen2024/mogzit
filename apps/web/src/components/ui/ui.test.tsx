import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, TextField } from '.';

describe('ui', () => {
  it('links field errors to the input', () => {
    render(<TextField label="Phone" hint="Ethiopian number" error="Required" />);
    const input = screen.getByRole('textbox', { name: 'Phone' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Ethiopian number Required');
  });

  it('disables a loading button', () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
