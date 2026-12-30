# AGENTS.md

Instructions for coding agents. [CONTRIBUTING.md](CONTRIBUTING.md) holds the module, UI,
authorship and safety rules; all of them apply to you.

## Before changing code

- Requirements: `docs/srs/MOGZIT_SRS_v2.0.md`. Search for your requirement IDs and read only
  those sections.
- Find the area's owner in `docs/TEAM_OWNERSHIP.md`. Flag changes outside your task's area.
- Build only what the task asks for. No new dependency without a stated reason.

## Verify

- `pnpm check` must pass before you report a task as done.
- Database changes also need `pnpm test:integration` against a disposable database.
- UI changes also need `pnpm test:e2e`.
- Report failures and skipped steps as they are.

## Guardrails

- Never read, print or commit `.env` values. Add new variables to `.env.example` as
  placeholders and validate them in `apps/api/src/config/env.ts`.
- Use synthetic data only.
- Do not edit merged migrations or `apps/api/src/generated/`.
- Commit under the human contributor's identity; do not push or merge unless asked.
