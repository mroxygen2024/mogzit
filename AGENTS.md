# AGENTS.md

Instructions for coding agents. [CONTRIBUTING.md](CONTRIBUTING.md) holds the module, UI,
authorship and safety rules; all of them apply to you.

## Before changing code

- Requirements: `docs/srs/MOGZIT_SRS_v2.0.md`. Search for your requirement IDs and read only
  those sections.
- Find the area's owner in `docs/TEAM_OWNERSHIP.md`. Flag changes outside your task's area.
- Build only what the task asks for. No new dependency without a stated reason.

## Execution

These rules supersede the workflow and Definition of done steps in
[CONTRIBUTING.md](CONTRIBUTING.md) wherever they conflict.

- Start implementing as soon as the relevant files are inspected. Work on the task's branch.
- Commit each meaningful milestone as soon as it is complete, in small, descriptive, atomic
  commits. No artificial or empty commits; do not hold everything until the feature is done.
- Do not push, merge, open pull requests, assign reviewers or request approvals.
- Avoid unnecessary documentation, dependencies and refactoring.
- Keep token use and execution time low.
- Report only the implementation summary, commit hashes, essential validation results and
  blockers. Stop when the requested feature is complete.

## Verify

- Do not write unnecessary tests or run the full test suite.
- Do essential security checks and targeted validation only (for example type check, lint and
  build of what changed).
- Report failures and skipped steps as they are.

## Guardrails

- Never read, print or commit `.env` values. Add new variables to `.env.example` as
  placeholders and validate them in `apps/api/src/config/env.ts`.
- Use synthetic data only.
- Never expose sensitive documents through public URLs.
- Never approve production identity verification from mock biometric results.
- Do not edit merged migrations or `apps/api/src/generated/`.
- Commit under the human contributor's identity; with accurate authorship.
