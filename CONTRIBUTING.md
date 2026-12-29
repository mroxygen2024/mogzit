# Contributing

## Workflow

1. Pick a task in `docs/DEVELOPMENT_ROADMAP.md` and open an issue with its ID, SRS
   requirement IDs, acceptance criteria and reviewer.
2. Branch from `main`: `feat/<task-id>-short-name`, `fix/…` or `docs/…`. Keep it short-lived.
3. Commit small, self-contained changes: `type(scope): summary` (Conventional Commits).
4. Run `pnpm check`, open a pull request, get one review, and keep CI green.

## Authorship

Commit under your own name and GitHub-verified email. Never commit as someone else or
rewrite another person's authorship. Credit pairing with `Co-authored-by` only when it
happened. Understand, review and credit AI-generated code under university rules.

## Module conventions

- Stay inside your module or feature. Import a sibling only through its `index` (enforced
  by `tests/architecture`).
- API: controller validates and authorizes, service holds invariants, repository persists,
  adapter isolates providers. Register routes in your module's `register`.
- Put request/response schemas in `packages/contracts/src/<domain>.ts`.
- Responses are `{data, meta}`; errors throw `AppError`.
- Guard every non-public route with `requireRole`/`requirePermission` and check ownership.
- Money is a decimal string or `Decimal`, never a float. Times are UTC.
- Schema changes need a new migration and review by the architect. Never edit a merged one.

## UI conventions

- Mobile first from 360px; 44px touch targets; keyboard and screen-reader usable.
- Use `components/ui` and theme tokens; add to them instead of copying.
- All visible strings go through `useT`. Do not add unreviewed Amharic or Afaan Oromo.
- Handle loading, empty, error, offline and success states.

## Never

Wallets, escrow, payouts, commission, refunds, business-license fields, real personal or
child data, secrets in git, or mock results presented as real verification.

## Definition of done (SRS 14.1)

Works end to end, validated, accessible, documented, tested, reviewed and merged.
