# ADR 0001: Modular monolith and toolchain

Status: proposed (29 December 2026)

## Decision

- pnpm workspace: `apps/web`, `apps/api`, `packages/contracts`. One API plus a BullMQ worker.
- Node 24 LTS, TypeScript 6.0, ESM. Exact versions are pinned in manifests and the lockfile.
- Modules expose only `index`; `tests/architecture` enforces it.

## Versions held back

- TypeScript 7: typescript-eslint supports below 6.1.
- ESLint 10: eslint-plugin-jsx-a11y supports up to 9.
- Prisma 8: the client and pg adapter were at 7.10.1.

Revisit when the tooling supports them.
