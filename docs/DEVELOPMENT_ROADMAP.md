# Development roadmap

Phases follow SRS 14. Each task is one issue and one or more small pull requests. Every task
also meets the definition of done in `CONTRIBUTING.md`. "Depends" lists task IDs; start
against ports and contracts when a dependency is unfinished.

## Foundation and platform (mroxygen2024)

| ID   | Task                                                                               | Depends | Acceptance criteria                                           |
| ---- | ---------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------- |
| F-01 | Repository settings: protected `main`, required CI and owner review, collaborators | –       | Direct push to `main` is rejected; CODEOWNERS shows no errors |
| F-02 | Encrypt private storage and PII fields with managed keys                           | –       | Authenticated encryption; tamper test fails; key never in git |
| F-03 | Transactional outbox relay and queue conventions                                   | –       | Retried job is idempotent; exhausted job is reviewable        |
| F-04 | OpenAPI 3.1 from contracts                                                         | A-01    | Generated document validates in CI                            |
| F-05 | PWA service worker, shell-only cache                                               | –       | No API, receipt or identity response is cached (test)         |
| F-06 | Upload pipeline: size, magic bytes, re-encode, EXIF strip, scan hook               | F-02    | Spoofed type and oversize rejected; EXIF removed              |
| F-07 | Staging deploy: Nginx, TLS, process supervision, backup and restore drill          | F-02    | Synthetic label visible; restore meets NFR-07                 |

## Phase 1: auth and profiles

| ID   | Owner      | Task                                            | Depends    | Acceptance criteria                                                                          |
| ---- | ---------- | ----------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| A-01 | fahmi551   | Register, OTP (AUTH-01, 02)                     | –          | Admin role rejected; OTP expires, single use, throttled; no account enumeration              |
| A-02 | fahmi551   | Login, refresh rotation, logout, CSRF (AUTH-03) | A-01       | Reused refresh token revokes its family; HttpOnly Secure cookies; implements `Authenticator` |
| A-03 | fahmi551   | Recovery, suspension, adult gate (AUTH-04, 05)  | A-02       | Reset and suspension revoke sessions                                                         |
| A-04 | fahmi551   | Auth screens and route guards (AUTH-06)         | A-02       | Guest browses; wrong role is redirected; resumable onboarding                                |
| P-01 | oii-233    | Family profile and avatar (PROF-01, 04)         | A-02, F-06 | Own profile only; invalid file rejected                                                      |
| P-02 | mikii-john | Nanny profile and availability (PROF-02, 03)    | A-02       | Invalid rates and slots rejected; client cannot set verification flags                       |

## Phase 2: verification and screening

| ID   | Owner      | Task                                               | Depends    | Acceptance criteria                                                 |
| ---- | ---------- | -------------------------------------------------- | ---------- | ------------------------------------------------------------------- |
| K-01 | mineme3    | Consent and mock identity session (KYC-01, 02, 07) | A-02       | No session without consent; raw biometrics never stored             |
| K-02 | mineme3    | Liveness and face match (KYC-03, 04)               | K-01       | Replayed or expired result rejected; no match without reference     |
| K-03 | mineme3    | Decisions, states, retry UI (KYC-05, 06, 08)       | K-02       | Only listed state transitions; mock results never give a real badge |
| K-04 | mineme3    | Exception review API (KYC-09)                      | K-03, S-01 | Reason required; audited; cannot claim provider verification        |
| V-01 | mikii-john | Credential submission (VET-01)                     | P-02, F-06 | Private object; owner-only status                                   |
| V-02 | yumna08    | Credential review and expiry (VET-02–04)           | V-01, S-01 | Expiry or revocation blocks new bookings; separate badges           |

## Phase 3: discovery, jobs, applications

| ID   | Owner      | Task                                               | Depends          | Acceptance criteria                                                     |
| ---- | ---------- | -------------------------------------------------- | ---------------- | ----------------------------------------------------------------------- |
| D-01 | oii-233    | Eligible caregiver search and detail (DISC-01, 02) | P-02, K-03, V-02 | Public DTO has no private fields; cursor paging; rate units never mixed |
| D-02 | oii-233    | Favorites and saved filters (DISC-03)              | D-01             | Family only; own list only                                              |
| J-01 | mikii-john | Jobs create, edit, close, browse (JOB-01–03)       | A-02             | Invalid dates and budgets rejected; no exact address public             |
| J-02 | mikii-john | Apply and versioned offers (APP-01, 02)            | J-01, K-03       | One application per job; offers immutable; stale version gives 409      |
| J-03 | mikii-john | Shortlist, reject, withdraw (APP-04)               | J-02             | Only listed transitions; both parties notified                          |

## Phase 4–6: bookings, messaging, payments

| ID   | Owner    | Task                                                    | Depends          | Acceptance criteria                                                            |
| ---- | -------- | ------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------ |
| B-01 | galo19pr | Atomic acceptance (APP-03, BOOK-01, 02)                 | J-02, K-03, V-02 | Concurrent accepts create one booking; overlap rejected; eligibility rechecked |
| B-02 | galo19pr | Start, complete, cancel, address (BOOK-03–05)           | B-01             | Disagreement goes to support; address only to confirmed participants           |
| M-01 | galo19pr | Chat REST and Socket.IO (CHAT-01–03)                    | J-03             | Non-participant cannot join; client ID dedupes; reconnect recovers             |
| M-02 | galo19pr | Block, hide, report from chat (CHAT-04)                 | M-01, S-03       | Blocked user cannot contact; support channel remains                           |
| N-01 | galo19pr | In-app notifications (NOT-01, 02)                       | F-03             | Correct recipient; no sensitive payload                                        |
| Y-01 | galo19pr | Record payment and mock verify (PAY-01, 02, 05)         | B-01             | Duplicate or mismatched reference rejected; history kept; idempotent           |
| Y-02 | galo19pr | Manual review, acknowledgement, issues (PAY-03, 04, 06) | Y-01, S-01       | "Evidence reviewed" is never "Provider verified"; no money movement            |

## Phase 7: trust, safety, administration

| ID   | Owner   | Task                                              | Depends    | Acceptance criteria                                              |
| ---- | ------- | ------------------------------------------------- | ---------- | ---------------------------------------------------------------- |
| S-01 | yumna08 | Admin roles, permissions, audit (ADMIN-01, 03)    | A-02       | Permission matrix tests; private provisioning; redacted audit    |
| S-02 | yumna08 | Queue UI and metrics (ADMIN-02, 04)               | S-01       | Paginated queues; reason required; no individual data in metrics |
| S-03 | yumna08 | Reports and suspension (SAFE-01–04)               | S-01       | Report without payment; suspended users keep support access      |
| S-04 | yumna08 | Reviews and moderation (REV-01–03)                | B-02, Y-01 | One per eligible booking; aggregate updated atomically           |
| S-05 | yumna08 | Privacy requests and security tests (PRIV-01, 02) | S-01, F-03 | Temporary evidence expires; IDOR and redaction tests pass        |

## Phase 8–9: hardening and capstone

| ID   | Owner        | Task                                               | Depends    | Acceptance criteria                                |
| ---- | ------------ | -------------------------------------------------- | ---------- | -------------------------------------------------- |
| S-06 | yumna08      | E2E journey, accessibility, k6 load                | phases 1–7 | T01–T17 evidence; measured results only            |
| F-08 | mroxygen2024 | Translation review and release gates (UX-03, 13.1) | S-06       | Native-speaker review; mocks refused in production |
| C-01 | all          | PAD, demo video, defense                           | S-06       | Each member explains their own contribution        |

## Open decisions (SRS 15)

Fayda access, biometric provider, payment verification permission, screening and retention
policy, visual identity and real deadlines. Confirm the capstone registration and
submission dates with the supervisor.
