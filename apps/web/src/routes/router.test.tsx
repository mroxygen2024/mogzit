import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './router';

const open = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('router', () => {
  it.each([
    ['/family', 'Family'],
    ['/nanny', 'Nanny'],
    ['/admin', 'Admin'],
  ])('%s uses its own area layout', async (path, label) => {
    open(path);
    expect(await screen.findByRole('banner')).toHaveTextContent(label);
  });

  it('marks the current section on its navigation link', async () => {
    open('/nanny/jobs');
    expect(await screen.findByRole('link', { name: 'Jobs' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it.each([
    ['/', 'Childcare you can evaluate with confidence'],
    ['/nanny/jobs', 'Jobs'],
    ['/admin/payments', 'Payments'],
    ['/missing', 'Page not found'],
  ])('renders %s', async (path, heading) => {
    open(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });
});
