export const USER_ROLES = ['family', 'nanny', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_PERMISSIONS = [
  'kyc:review',
  'credentials:review',
  'payment:review',
  'reports:manage',
  'users:suspend',
  'roles:manage',
  'audit:read',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];
