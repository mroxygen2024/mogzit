# Mogzit

Childcare marketplace for Ethiopia. Requirements: [docs/srs/MOGZIT_SRS_v2.0.md](docs/srs/MOGZIT_SRS_v2.0.md).

**Status:** foundation plus family/nanny registration with phone verification (AUTH-01, 02).
Sign-in and other features are not built. All external providers are synthetic mocks; nothing
here verifies a real identity or payment, and no SMS is sent.

## Setup

Needs Node 24, pnpm (version in `package.json`), PostgreSQL 16+ and Redis 7+.
Optional containers: `docker compose -f infra/docker-compose.yml up -d`.

```sh
cp .env.example .env   # set DATABASE_URL, JWT_SIGNING_KEY and PII_DIGEST_KEY (32+ chars), PII_KEY_REFERENCE
pnpm install
pnpm db:deploy
pnpm db:seed           # admin roles and permissions only
pnpm dev               # web :5173, API :4000, contracts watch
pnpm --filter @mogzit/api dev:worker
```

Without Docker, first create the role and database named in `DATABASE_URL` and start Redis.
The role needs `CREATEDB` for `pnpm db:migrate`, not for `pnpm db:deploy`.

With the dev server running, http://localhost:5173/dev/components shows every shared component.
The page is not part of production builds.

Check that the API is up:

```sh
curl http://localhost:4000/api/v1/health/live    # process is running
curl http://localhost:4000/api/v1/health/ready   # PostgreSQL and Redis are reachable, else 503
```

## Commands

| Command                 | Purpose                                                                       |
| ----------------------- | ----------------------------------------------------------------------------- |
| `pnpm check`            | Format check, lint, typecheck, unit tests, build                              |
| `pnpm test:integration` | Database tests; needs a migrated disposable `DATABASE_URL` in the shell       |
| `pnpm test:e2e`         | Mobile accessibility smoke (run `pnpm exec playwright install chromium` once) |
| `pnpm db:migrate`       | Create a migration after editing `prisma/schema.prisma`                       |

## Layout

```
apps/web            React PWA: features/, components/ui, layouts, routes, lib, i18n
apps/api            Express: modules/, middleware, adapters, workers, config
packages/contracts  Shared Zod schemas, roles, state machines
prisma              Schema, migrations, seed
tests               architecture, integration, e2e, security, load
docs                SRS, ADRs, ownership, roadmap
```

See [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) for coding agents, [team ownership](docs/TEAM_OWNERSHIP.md) and the
[roadmap](docs/DEVELOPMENT_ROADMAP.md).
