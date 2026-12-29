import type { ApiModule } from '../module.js';
import { AppError } from '../../middleware/errors.js';

export const healthModule: ApiModule = {
  name: 'health',
  register: (router, { db, pingRedis }) => {
    router.get('/health/live', (_req, res) => {
      res.json({ data: { status: 'ok' }, meta: {} });
    });
    router.get('/health/ready', async (_req, res) => {
      const [database, redis] = await Promise.all([
        db.$queryRaw`SELECT 1`.then(
          () => true,
          () => false,
        ),
        pingRedis(),
      ]);
      if (!database || !redis) throw new AppError('DEPENDENCY_UNAVAILABLE', 'Not ready');
      res.json({ data: { status: 'ready' }, meta: {} });
    });
  },
};
