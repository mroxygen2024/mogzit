// Synthetic reference data only: admin roles and permissions. No users, no personal data.
import { ADMIN_PERMISSIONS, type AdminPermission } from '@mogzit/contracts';
import { createDb } from '../apps/api/src/config/db.js';

const roles: Record<string, AdminPermission[]> = {
  'KYC reviewer': ['kyc:review', 'credentials:review'],
  'Payment reviewer': ['payment:review'],
  'Support moderator': ['reports:manage', 'users:suspend'],
  'Super admin': [...ADMIN_PERMISSIONS],
};

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const db = createDb(url);

for (const [name, permissions] of Object.entries(roles)) {
  const role = await db.adminRole.upsert({
    where: { name },
    update: {},
    create: { name, description: name },
  });
  await db.adminPermission.createMany({
    data: permissions.map((permissionKey) => ({ roleId: role.id, permissionKey })),
    skipDuplicates: true,
  });
}
await db.$disconnect();
