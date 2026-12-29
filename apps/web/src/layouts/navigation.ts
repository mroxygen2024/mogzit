import type { MessageKey } from '../i18n';

export type Audience = 'guest' | 'family' | 'nanny' | 'admin';
type Item = { to: string; label: MessageKey };

export const navigation: Record<Audience, Item[]> = {
  guest: [
    { to: '/', label: 'nav.home' },
    { to: '/explore', label: 'nav.explore' },
    { to: '/how-it-works', label: 'nav.how' },
    { to: '/sign-in', label: 'nav.signIn' },
  ],
  family: [
    { to: '/family', label: 'nav.home' },
    { to: '/family/explore', label: 'nav.explore' },
    { to: '/family/bookings', label: 'nav.bookings' },
    { to: '/family/profile', label: 'nav.profile' },
  ],
  nanny: [
    { to: '/nanny', label: 'nav.home' },
    { to: '/nanny/jobs', label: 'nav.jobs' },
    { to: '/nanny/bookings', label: 'nav.bookings' },
    { to: '/nanny/profile', label: 'nav.profile' },
  ],
  admin: [
    { to: '/admin', label: 'nav.overview' },
    { to: '/admin/verification', label: 'nav.verification' },
    { to: '/admin/payments', label: 'nav.payments' },
    { to: '/admin/reports', label: 'nav.reports' },
    { to: '/admin/users', label: 'nav.users' },
  ],
};
