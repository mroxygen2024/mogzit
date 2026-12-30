import type { MessageKey } from '../i18n';
import type { IconName } from './icons';

export type Audience = 'guest' | 'family' | 'nanny' | 'admin';
export type NavItem = { to: string; label: MessageKey; icon: IconName };

/** The first item of each list is the area's home. */
export const navigation: Record<Audience, NavItem[]> = {
  guest: [
    { to: '/', label: 'nav.home', icon: 'home' },
    { to: '/explore', label: 'nav.explore', icon: 'search' },
    { to: '/how-it-works', label: 'nav.how', icon: 'help' },
    { to: '/sign-in', label: 'nav.signIn', icon: 'signIn' },
    { to: '/register', label: 'nav.register', icon: 'person' },
  ],
  family: [
    { to: '/family', label: 'nav.home', icon: 'home' },
    { to: '/family/explore', label: 'nav.explore', icon: 'search' },
    { to: '/family/bookings', label: 'nav.bookings', icon: 'calendar' },
    { to: '/family/profile', label: 'nav.profile', icon: 'person' },
  ],
  nanny: [
    { to: '/nanny', label: 'nav.home', icon: 'home' },
    { to: '/nanny/jobs', label: 'nav.jobs', icon: 'briefcase' },
    { to: '/nanny/bookings', label: 'nav.bookings', icon: 'calendar' },
    { to: '/nanny/profile', label: 'nav.profile', icon: 'person' },
  ],
  admin: [
    { to: '/admin', label: 'nav.overview', icon: 'home' },
    { to: '/admin/verification', label: 'nav.verification', icon: 'shield' },
    { to: '/admin/payments', label: 'nav.payments', icon: 'card' },
    { to: '/admin/reports', label: 'nav.reports', icon: 'flag' },
    { to: '/admin/users', label: 'nav.users', icon: 'people' },
  ],
};
