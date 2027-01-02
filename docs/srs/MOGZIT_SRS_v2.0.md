# Mogzit — Software and System Requirements Specification

**Version:** 2.0 | **Date:** 29 December 2026 | **Status:** Proposed baseline for team approval

**Product:** Ethiopian babysitting and childcare marketplace  
**Document type:** SRS & SyRS, structured with reference to ISO/IEC/IEEE 29148  
**Supersedes:** Mogzit SRS v1.0. This is a standalone replacement, not an implementation report.

## 1. Purpose and scope

Mogzit connects adult parents/guardians with adult individual caregivers. Its goal is to make finding, evaluating and booking childcare simple while protecting identities, children and private household information. The deliverable is a responsive web application/PWA, an API and a restricted administration console. It is not a childcare agency, financial intermediary or guarantee of caregiver safety.

### 1.1 Scope decisions

- Payment verification and recipient acknowledgement only. Families pay caregivers outside Mogzit. No payment initiation, custody, wallet, escrow, commission deduction, payout, withdrawal or refund execution.
- Identity verification from Fayda ID images, liveness detection, face matching and manual review (no direct Fayda integration); caregiver background screening remains a distinct process.
- No business-license, company registration or tax-ID requirement for individual users. This does not establish that the platform operator is exempt from applicable legal or provider obligations.
- Clean mobile-first UX, progressive onboarding and minimal data collection.
- Strict family/nanny account separation; admins are provisioned privately.
- No general domestic-services marketplace, native mobile app, live child surveillance or automated biometric-only rejection in the initial scope.

### 1.2 Stakeholders

| Actor | Goal |
|---|---|
| Guest | Understand the service and browse limited public caregiver information |
| Family | Discover caregivers, post jobs, agree terms, record payments and review care |
| Nanny | Verify identity, advertise availability, apply and manage bookings |
| KYC reviewer | Review identity exceptions and caregiver credentials |
| Payment reviewer | Review payment evidence without moving money |
| Support moderator | Resolve reports, restrict accounts and support users |
| Super admin | Manage permissions and oversee platform operations |
| Faculty supervisor | Assess requirements, implementation and evidence of learning |

### 1.3 Objectives and success measures

By the approved capstone deadline, demonstrate a complete synthetic-data journey from registration to verified caregiver discovery, job application, booking, external-payment evidence, completion and review. Demonstrate rejection of unauthorized actions, duplicate references and invalid verification results. Target WCAG 2.2 AA for core flows, p95 API latency below 250 ms under the defined load test, and at least 80% branch coverage for critical domain services. These are proposed engineering targets, not measured results.

### 1.4 External dependencies and release gates

| Dependency | Required confirmation | Prototype approach |
|---|---|---|
| Fayda | Authorized relying-party access, permitted claims, consent and identity reference availability | Explicitly labeled synthetic provider |
| Liveness and face matching | Authorized provider, supported devices, thresholds, privacy and error rates | Synthetic outcomes and contract tests |
| Payment verification | Permission to verify direct person-to-person transactions, recipient and amount visibility | Mock verifier plus manual evidence workflow |
| OTP | WhatsApp Business Cloud API access, approved authentication template, cost, delivery reliability | Development-only mock adapter |
| Legal and safeguarding | Applicable Ethiopian privacy, biometric, childcare, labor and reporting obligations | No real child data or live bookings until reviewed |

Never claim a live integration works until its contract and authorization are confirmed. Mock results must not produce real-world verification badges. Production must fail closed if a required verification provider is unavailable.

## 2. Functional requirements

Priority: M = must for capstone baseline unless explicitly marked production gate; S = should; C = could. Each requirement has a stable ID used in issues, tests and the traceability matrix.

| ID | Priority | Requirement / acceptance condition |
|---|---|---|
| AUTH-01 | M | Register as family or nanny with name, unique normalized phone/email and password; reject public admin registration and role changes. |
| AUTH-02 | M | Verify the phone with a six-digit OTP delivered only through the WhatsApp Business Cloud API using an approved authentication template (no SMS, email or Telegram delivery for now). Store a keyed hash; expire after 5 minutes; single use; 60-second resend cooldown; limit attempts, sends per number and requests per IP; never return or log codes outside the development mock; do not disclose account existence. Persist the verification time. |
| AUTH-03 | M | Login, logout, rotate refresh tokens and revoke sessions; reject expired/reused tokens. |
| AUTH-04 | M | Password recovery using verified channel; revoke sessions after reset. |
| AUTH-05 | M | Enforce adult eligibility before transactional access; suspend access when account is disabled. |
| AUTH-06 | M | Allow guest discovery without exposing sensitive details; require account only for personalized or transactional actions. |
| PROF-01 | M | Family can edit own minimal profile, approximate area and language preferences. |
| PROF-02 | M | Nanny can edit bio, experience, age groups served, maximum children, skills, languages and hourly/daily/monthly rates. |
| PROF-03 | M | Nanny can manage availability and profile visibility; verification flags are server-controlled. |
| PROF-04 | M | Upload profile photo with file validation; remove own photo. |
| KYC-01 | M | Present purpose, consent and privacy notice before identity or biometric collection; record the notice version; allow withdrawal before a decision. |
| KYC-02 | M | Capture or upload the front and back of the Fayda ID as images. Validate decoded type, size, resolution, brightness and sharpness server-side and re-encode. No direct Fayda integration, manual Fayda number entry or business license; an upload alone never verifies identity. |
| KYC-03 | M | Verify liveness with a fresh provider-bound capture/session; reject replayed or expired results. Face detection is not liveness detection. A labeled mock is allowed in development only. |
| KYC-04 | M | Match the live face against the portrait on the uploaded ID front through the verification provider; a mismatch is never auto-rejected and cannot be approved. |
| KYC-05 | M | Reviewer confirms adult eligibility from the document before approval. Duplicate-identity detection is deferred: it needs an approved identity reference (see open decisions). |
| KYC-06 | M | Statuses NOT_STARTED, PENDING (started, not submitted), UNDER_REVIEW, VERIFIED, REJECTED with resubmission; also RETRY_REQUIRED, UNAVAILABLE, EXPIRED and REVOKED. Progress is saved; show clear recovery steps. |
| KYC-07 | M | Record provider reference, check outcomes, decision, policy version, consent and timestamps. Keep ID and live images encrypted and private only until the decision; delete abandoned attempts after 24 hours. |
| KYC-08 | M | Require verified adult family before accepting a booking and verified adult nanny before applying/acceptance. |
| KYC-09 | M | Reviewer can inspect permitted evidence and record reasoned decisions; manual review cannot falsely claim provider verification. |
| VET-01 | M | Nanny submits police clearance and optional CPR/First Aid, childcare certificates and references. |
| VET-02 | M | Reviewer records issuer, expiry and decision separately for each credential; self-claims are not verified badges. |
| VET-03 | M | Production bookings require approved background screening; expiry/revocation blocks new bookings and triggers review of active bookings. |
| VET-04 | S | Verify references with consent and record outcome, not public contact details. |
| DISC-01 | M | Browse verified eligible caregiver cards and detail pages without private identifiers. |
| DISC-02 | M | Filter by approximate area, availability, age-group experience, language, rates and verified qualifications. |
| DISC-03 | S | Save favorite caregivers and persist filters. |
| JOB-01 | M | Family creates job with care type, age brackets, child count, duties, schedule, budget and approximate area. |
| JOB-02 | M | Family edits/closes own open job; accepted terms cannot silently change. |
| JOB-03 | M | Nannies browse open jobs with pagination and filters; no public exact address or child identifiers. |
| APP-01 | M | Eligible nanny applies once per job with proposed amount, schedule and introduction. |
| APP-02 | M | Both parties can propose revised terms; each offer version is immutable and attributable. |
| APP-03 | M | Family accepts current offer atomically; competing applications close and one booking is created. |
| APP-04 | M | Nanny withdraws pending application; family rejects pending application; both receive status updates. |
| BOOK-01 | M | Booking stores agreed total, currency, schedule and terms snapshot; changes require mutual consent. |
| BOOK-02 | M | Prevent overlapping confirmed nanny bookings using transaction-safe constraints. |
| BOOK-03 | M | Participants can confirm service start and completion; disagreement goes to support. |
| BOOK-04 | M | Cancellation records actor, reason and timestamp; no automatic money movement. |
| BOOK-05 | M | Exact service address is optional and shared only with authorized confirmed participants. |
| PAY-01 | M | Record external payment reference, method, amount, currency and optional receipt for a booking. |
| PAY-02 | M | Verify through authorized provider when available; validate transaction success, amount, currency, recipient and unique reference. |
| PAY-03 | M | Manual evidence review records reviewer and reason; receipt alone cannot establish provider verification. |
| PAY-04 | M | Nanny independently acknowledges receipt; acknowledgement is not provider verification. |
| PAY-05 | M | Show verification source and status; reject duplicate or mismatched references; allow corrected submissions without erasing history. |
| PAY-06 | M | Participants report payment issues; moderators document resolution without executing refunds or transfers. |
| CHAT-01 | M | Private messaging between authorized booking/application participants; unlock on shortlist or acceptance. |
| CHAT-02 | M | Persist text messages, paginate history, support read status and reconnect recovery. |
| CHAT-03 | S | Support private validated attachments; location sharing is explicit and restricted. |
| CHAT-04 | M | Report/block users; hide messages for the requesting user; retain evidence only under defined retention policy. |
| NOT-01 | M | In-app notifications for verification, applications, booking changes, payment status and reports; mark read. |
| NOT-02 | S | Opt-in push/email notifications without sensitive content. |
| REV-01 | M | Family can submit one review per completed booking; payment verification or recipient acknowledgement is required for ordinary review eligibility. |
| REV-02 | M | Rating 1–5, optional comment and subratings for safety, communication, punctuality, care quality and professionalism. |
| REV-03 | M | Update rating aggregates transactionally; report abusive reviews; allow moderated correction. |
| SAFE-01 | M | Report safety incident or suspicious user regardless of payment/review eligibility. |
| SAFE-02 | M | Restrict new bookings for suspended users; preserve access to support and necessary existing records. |
| SAFE-03 | M | Display distinct identity, background and qualification badges; never label a person guaranteed safe. |
| SAFE-04 | S | Optional private emergency contact with consent; provide clear emergency guidance without promising emergency response. |
| ADMIN-01 | M | Provision granular admin roles; enforce permissions on every server route. |
| ADMIN-02 | M | KYC, credential, payment evidence and report queues with search, pagination and reasoned decisions. |
| ADMIN-03 | M | Audit privileged reads and writes; redact secrets and sensitive payloads. |
| ADMIN-04 | S | Aggregate operational metrics without exposing individual sensitive data. |
| PRIV-01 | M | Users can request data access, correction and deletion; process subject to documented lawful retention. |
| PRIV-02 | M | Restrict sensitive data access and automatically expire temporary evidence. |
| UX-01 | M | All core journeys usable at 360px width, with keyboard navigation, clear labels and accessible errors. |
| UX-02 | M | Provide loading, empty, offline, retry, success and error states; preserve non-sensitive unfinished form data. |
| UX-03 | M | Externalize UI strings; support English, Amharic and Afaan Oromo with reviewed translations for release. |

## 3. Architecture and technology

Use a modular monolith with separate asynchronous worker process. No microservices are required. Each module owns its domain logic; controllers validate and authorize, services enforce invariants, repositories perform persistence, adapters isolate external providers.

```mermaid
flowchart TD
  F[Family / Nanny PWA] --> N[Nginx HTTPS]
  A[Admin console] --> N
  N --> API[Express API + Socket.IO]
  API --> DB[(PostgreSQL / Prisma)]
  API --> R[(Redis)]
  API --> S[Private object storage]
  R --> W[BullMQ worker]
  W --> DB
  W --> S
  W --> K[Authorized Fayda adapter]
  W --> L[Liveness / face match adapter]
  W --> P[Read-only payment verification adapter]
  W --> O[OTP / notification adapter]
```

| Layer | Baseline |
|---|---|
| Client | React, TypeScript, Vite, React Router, TanStack Query |
| UI | Tailwind CSS, accessible shared components, React Hook Form, Zod |
| Server | Supported Node.js LTS, Express, TypeScript, Zod |
| Persistence | PostgreSQL, Prisma migrations, SQL constraints |
| Async / realtime | Redis, BullMQ, Socket.IO |
| Storage | Private S3-compatible storage or encrypted local development storage |
| Security | TLS, bcrypt, JWT, rotating refresh sessions, RBAC, encryption and audit |
| Delivery | GitHub Actions, Nginx, VPS, optional Docker Compose |
| QA | Vitest, React Testing Library, Supertest, Playwright, k6 |

Pin compatible supported versions at initialization; record decisions in ADRs. Do not require Docker for local development; provide native setup and optional container setup.

### 3.1 Repository layout

```text
mogzit/
  apps/web/src/{features,components,layouts,routes,lib,i18n}
  apps/api/src/{modules,middleware,adapters,workers,config}
  packages/contracts/
  prisma/{schema.prisma,migrations,seed.ts}
  tests/{integration,e2e,security,load}
  docs/{srs,adr,api,testing,capstone}
  infra/
  .github/workflows/
  README.md
  .env.example
```

### 3.2 Request and integration rules

Request ID → security headers/CORS → bounded body parser → rate limit → authentication → authorization and ownership → schema validation → domain service → transaction → response. Webhook raw-body signature validation must occur before JSON parsing where required by provider contract. Use transactional outbox for reliable post-commit notifications. Queue jobs have bounded retries, backoff, idempotency and dead-letter review. Never log raw provider payloads containing identity or biometric data.

## 4. Data model and dictionary

All primary IDs UUID; timestamps UTC (`timestamptz`); display local time using Africa/Addis_Ababa. Monetary values use `numeric(12,2)` or integer minor units, never floating point. All foreign keys indexed as needed. Sensitive fields encrypted with managed keys. The following is the logical schema; migrations are authoritative after review.

| Entity | Fields and constraints |
|---|---|
| users | id PK, role enum family/nanny/admin, name, normalized_email unique, phone lookup unique (keyed digest if encrypted), encrypted_phone, password_hash, phone_verified_at, status, locale, created_at, updated_at |
| admin_roles | id PK, name unique, description |
| admin_permissions | role_id FK, permission_key; composite PK |
| admin_assignments | user_id FK, role_id FK; composite PK |
| sessions | id PK, user_id FK, refresh_token_hash, family_id (rotation family), expires_at, revoked_at |
| family_profiles | user_id PK/FK, approximate_area, bio, avatar_key, visibility |
| nanny_profiles | user_id PK/FK, bio, experience_years >=0, max_children >0, approximate_area, hourly_rate, daily_rate, monthly_rate, available, visibility, avatar_key, average_rating, review_count |
| nanny_skills / nanny_languages / nanny_age_groups | nanny_id FK, controlled vocabulary value; composite PK |
| availability_slots | id PK, nanny_id FK, weekday, start_local, end_local, timezone; validate ranges |
| verification_sessions | id PK, user_id FK, provider, provider_session_ref unique, status, expires_at, policy_version, liveness_expires_at, submitted_at, decided_at, decision_reason, created_at |
| kyc_documents | id PK, session_id FK, kind (front/back/selfie), object_key (encrypted private object), created_at; unique(session_id,kind) |
| identity_checks | id PK, session_id FK, type (fayda/liveness/face_match/adult/duplicate), outcome, provider_reference, checked_at, expires_at, reason_code, environment |
| identity_claims | user_id PK/FK, provider_subject_digest unique where available, adult_eligible, verified_at, expires_at; minimal authorized claims only |
| consents | id PK, user_id FK, purpose, notice_version, granted_at, withdrawn_at |
| caregiver_credentials | id PK, nanny_id FK, type, issuer, private_object_key, issued_at, expires_at, status, reviewer_id FK, decision_reason |
| jobs | id PK, family_id FK, title, description, care_type, child_count, age_brackets, duties, approximate_area, budget_min/max, start/end, schedule, requirements, status, version |
| applications | id PK, job_id FK, nanny_id FK, introduction, status, created_at; unique(job_id,nanny_id) |
| offers | id PK, application_id FK, version, proposer_id FK, amount, currency ETB, schedule, terms, created_at; unique(application_id,version) |
| bookings | id PK, job_id FK unique, accepted_offer_id FK unique, family_id FK, nanny_id FK, amount, currency, terms_snapshot, start_at, end_at, status, version |
| booking_addresses | booking_id PK/FK, encrypted_address, access_granted_at |
| booking_events | id PK, booking_id FK, actor_id FK, event_type, reason, created_at |
| payment_records | id PK, booking_id FK, submitter_id FK, provider, reference_digest, encrypted_reference, claimed_amount, currency, private_receipt_key, verification_status, created_at; unique(provider,reference_digest) |
| payment_checks | id PK, payment_id FK, source provider/manual, outcome, reviewer_id nullable FK, provider_reference, verified_amount nullable, reason_code, checked_at |
| payment_acknowledgements | payment_id PK/FK, nanny_id FK, acknowledged_at, revoked_at, reason |
| payment_issues | id PK, payment_id FK, reporter_id FK, status, reason, resolution_note, resolved_by, timestamps |
| conversations | id PK, application_id FK unique, family_id FK, nanny_id FK, status |
| messages | id PK, conversation_id FK, sender_id FK, client_message_id, type, encrypted_content, private_attachment_key, created_at; unique(sender_id,client_message_id) |
| message_visibility | message_id FK, user_id FK, hidden_at, read_at; composite PK |
| reviews | id PK, booking_id FK unique, family_id FK, nanny_id FK, rating 1–5, subratings, comment, moderation_status, created_at |
| favorites | family_id FK, nanny_id FK; composite PK |
| reports | id PK, reporter_id FK, subject_user_id FK, booking_id nullable FK, category, severity, status, private_description, assigned_admin_id, timestamps |
| blocks | blocker_id FK, blocked_id FK; composite PK |
| notifications | id PK, user_id FK, type, safe_payload, read_at, created_at |
| audit_events | id PK, actor_id nullable FK, action, resource_type, resource_id, reason_code, request_id, created_at; append-only restricted access |
| privacy_requests | id PK, user_id FK, type, status, resolution, timestamps |
| outbox_events | id PK, event_type, aggregate_id, minimal_payload, created_at, published_at, attempts |

### 4.1 Core ERD

```mermaid
erDiagram
 USERS ||--o| FAMILY_PROFILES : has
 USERS ||--o| NANNY_PROFILES : has
 USERS ||--o{ VERIFICATION_SESSIONS : starts
 VERIFICATION_SESSIONS ||--o{ IDENTITY_CHECKS : contains
 USERS ||--o{ CONSENTS : grants
 NANNY_PROFILES ||--o{ CAREGIVER_CREDENTIALS : submits
 FAMILY_PROFILES ||--o{ JOBS : posts
 JOBS ||--o{ APPLICATIONS : receives
 NANNY_PROFILES ||--o{ APPLICATIONS : submits
 APPLICATIONS ||--o{ OFFERS : negotiates
 JOBS ||--o| BOOKINGS : creates
 OFFERS ||--o| BOOKINGS : accepted_as
 BOOKINGS ||--o{ PAYMENT_RECORDS : records
 PAYMENT_RECORDS ||--o{ PAYMENT_CHECKS : reviewed_by
 PAYMENT_RECORDS ||--o| PAYMENT_ACKNOWLEDGEMENTS : acknowledged
 APPLICATIONS ||--o| CONVERSATIONS : opens
 CONVERSATIONS ||--o{ MESSAGES : contains
 BOOKINGS ||--o| REVIEWS : permits
 USERS ||--o{ REPORTS : submits
```

### 4.2 Integrity rules

Enforce one accepted booking per job and one application per nanny/job. Use serializable transactions or row locking plus unique constraints for acceptance. Use PostgreSQL exclusion constraint over nanny and confirmed time ranges (or equivalent transaction-safe locking); test concurrent acceptance. No direct client writes to verification, ratings, payment decisions or role fields. Separate public profile DTOs from private records. Avoid unbounded JSON arrays for relationships; JSONB is acceptable for immutable terms snapshots and bounded structured duties.

## 5. Authorization and authentication

| Capability | Guest | Family | Nanny | KYC reviewer | Payment reviewer | Support | Super admin |
|---|---|---|---|---|---|---|---|
| Public discovery | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Edit own profile | No | Yes | Yes | No | No | No | No |
| Post job / accept offer | No | Own | No | No | No | No | No |
| Apply / negotiate | No | Own offers | Own | No | No | No | No |
| Submit payment evidence | No | Own | No | No | No | No | No |
| Acknowledge payment | No | No | Own | No | No | No | No |
| Review identity/credentials | No | No | No | Yes | No | No | Permission |
| Review payment evidence | No | No | No | No | Yes | No | Permission |
| Investigate reports | No | Own | Own | No | No | Assigned | Permission |
| Manage admin permissions | No | No | No | No | No | No | Yes |

Admin permissions are explicit (`kyc:review`, `credentials:review`, `payment:review`, `reports:manage`, `users:suspend`, `roles:manage`, `audit:read`). No blanket sensitive data access even for super admins; require purpose and audit. Use MFA for administrators before production. Access token 15 minutes, rotating refresh token up to 7 days (proposed). Store refresh token hash server-side, browser token in Secure HttpOnly SameSite cookie; protect cookie-authenticated writes against CSRF. Do not persist tokens in localStorage. Revoke sessions on logout, password reset and suspension. Password minimum 12 characters, allow passphrases and password managers, bcrypt cost 12 subject to benchmark. Rate-limit OTP/login per account and IP, with temporary lockout and safe recovery.

## 6. Core workflows and state machines

### 6.1 Identity verification

```mermaid
sequenceDiagram
 actor U as User
 participant API
 participant B as Liveness / face match adapter
 participant R as Reviewer
 U->>API: Consent and start
 U->>API: ID front and back images
 API->>API: Validate quality, re-encode, encrypt
 API->>B: Fresh bound session
 U->>API: Live capture
 API->>B: Capture and ID portrait
 B-->>API: Liveness and face match outcomes
 U->>API: Submit
 API->>R: Restricted review
 R-->>API: Reasoned approve or reject
 API->>API: Delete images
 API-->>U: Verified, or rejected with reason
```

```mermaid
stateDiagram-v2
 [*] --> NOT_STARTED
 NOT_STARTED --> PENDING: consent
 PENDING --> UNDER_REVIEW: submit
 UNDER_REVIEW --> VERIFIED: reviewer approves
 UNDER_REVIEW --> REJECTED: reviewer rejects
 REJECTED --> PENDING: resubmit
 VERIFIED --> EXPIRED
 VERIFIED --> REVOKED
 EXPIRED --> PENDING
```

Identity status and caregiver credential status are independent. Manual review may resolve exceptions only with sufficient authorized evidence. Never substitute OCR, a document checksum, an ID upload or a selfie alone for verification or liveness. A manual approval is not a Fayda provider verification and must not be labeled as one. In production, results from mock providers never count as verified. Do not expose thresholds or raw scores publicly. Provider-specific thresholds require calibration and documented approval; test false acceptance, false rejection, accessibility and demographic performance. Offer accessible retry and human support. No custom biometric model training on user data.

### 6.2 Jobs, offers and bookings

```mermaid
sequenceDiagram
 actor F as Family
 actor N as Nanny
 participant API
 participant DB
 F->>API: Post job
 N->>API: Apply with offer
 F->>API: Counteroffer (optional)
 N->>API: Accept terms / propose revision
 F->>API: Accept current agreed offer
 API->>DB: Lock job, validate eligibility and availability
 API->>DB: Create booking, close competing applications, outbox
 DB-->>API: Commit
 API-->>F: Booking confirmed
 API-->>N: Booking confirmed
```

Job states: DRAFT → OPEN → BOOKED → COMPLETED; DRAFT/OPEN → CLOSED or CANCELED; BOOKED → CANCELED only through booking cancellation. Application states: PENDING → SHORTLISTED → ACCEPTED; PENDING/SHORTLISTED → REJECTED or WITHDRAWN. Acceptance requires the nanny's current offer or explicit nanny assent to the family's current offer. Reject stale versions with 409. Booking states:

```mermaid
stateDiagram-v2
 [*] --> CONFIRMED
 CONFIRMED --> IN_PROGRESS: service starts
 IN_PROGRESS --> COMPLETION_PENDING: one party confirms
 COMPLETION_PENDING --> COMPLETED: both confirm
 CONFIRMED --> CANCELED
 IN_PROGRESS --> CANCELED: documented cancellation
 COMPLETION_PENDING --> DISPUTED
 DISPUTED --> COMPLETED: documented resolution
 DISPUTED --> CANCELED: documented resolution
```

Payment is independent of service state. Agreed terms define when payment is due; no universal prepayment requirement. Safety reports remain available regardless of booking/payment state.

### 6.3 External payment verification

```mermaid
sequenceDiagram
 actor F as Family
 actor N as Nanny
 participant M as Mogzit
 participant V as Authorized verifier
 participant R as Payment reviewer
 F->>N: Pay directly outside Mogzit
 F->>M: Submit transaction reference and optional receipt
 M->>V: Read-only verification (if authorized)
 alt Provider confirms all required attributes
 V-->>M: Verified transaction result
 M-->>F: Provider verified
 else No API or incomplete evidence
 M->>R: Evidence review
 R-->>M: Evidence accepted/rejected with reason
 end
 N->>M: Independently acknowledge receipt
 M-->>F: Show separate receipt acknowledgement
```

```mermaid
stateDiagram-v2
 [*] --> SUBMITTED
 SUBMITTED --> UNDER_REVIEW
 UNDER_REVIEW --> PROVIDER_VERIFIED
 UNDER_REVIEW --> EVIDENCE_ACCEPTED
 UNDER_REVIEW --> REJECTED
 UNDER_REVIEW --> UNVERIFIABLE
 UNVERIFIABLE --> UNDER_REVIEW: additional evidence
 EVIDENCE_ACCEPTED --> UNDER_REVIEW: new provider evidence
 PROVIDER_VERIFIED --> REVOKED: provider correction
```

Recipient acknowledgement is a separate boolean/timestamp, not a verification state. Dispute is a separate issue record, not destructive replacement of verification history. Show `Not submitted` when no payment record exists. A receipt or manual review is labeled **Evidence reviewed**, never **Provider verified**. Match recipient, amount, currency, transaction status and reference; missing attributes prevent provider-verified status. Support partial payments through separate records; aggregate only distinct valid records, show claimed, independently verified and acknowledged totals separately. Do not double count records that satisfy both. No automatic refund, fee or payout. Provider callback signature, timestamp and replay rules are implemented only from confirmed provider contracts.

### 6.4 Messaging and reviews

Authorize conversation membership on every REST and socket operation; block unauthorized joins. Persist before broadcasting. Deduplicate by client message ID. Reconnect fetches missed messages. Reviews require completed booking and provider-verified or recipient-acknowledged payment; payment disputes do not suppress safety reports. Moderate abusive content without hiding legitimate negative feedback. Display average rating and count; no opaque numerical trust score in MVP.

## 7. REST API and realtime contract

Base `/api/v1`; JSON except multipart or signed uploads. Standard response `{data, meta}`; error `{error:{code,message,fieldErrors,requestId}}`. HTTP 400 malformed, 401 unauthenticated, 403 forbidden, 404 absent or concealed resource, 409 conflict, 422 invalid domain input, 429 throttled, 503 dependency unavailable. Cursor pagination default 20 max 100. All mutations validate ownership and state; use idempotency keys for booking acceptance, payment submission and provider session creation.

| Method and route | Actor | Purpose |
|---|---|---|
| POST /auth/register | Guest | Register family/nanny |
| POST /auth/otp/send | Guest/user | Send bounded OTP challenge (registration issues the first one) |
| POST /auth/otp/resend | Guest/user | Replace and resend the code after the cooldown |
| POST /auth/otp/verify | Guest/user | Verify challenge |
| POST /auth/login | Guest | Create session |
| POST /auth/refresh | Session | Rotate session |
| POST /auth/logout | User | Revoke session |
| POST /auth/password/forgot | Guest | Start recovery; sends a recovery code on WhatsApp |
| POST /auth/password/resend | Guest | Replace and resend the recovery code after the cooldown |
| POST /auth/password/verify | Guest | Trade the recovery code for a 10-minute single-use reset token |
| POST /auth/password/reset | Guest | Set the new password and revoke all sessions |
| GET /me | User | Own account and capability flags |
| PATCH /me/profile | User | Own basic profile |
| PATCH /me/nanny-profile | Nanny | Caregiver profile |
| PUT /me/availability | Nanny | Availability slots |
| POST /me/avatar | User | Validated avatar upload |
| GET /nannies | Guest/user | Public eligible caregiver discovery |
| GET /nannies/:id | Guest/user | Public caregiver detail |
| PUT /me/favorites/:id | Family | Save favorite |
| DELETE /me/favorites/:id | Family | Remove favorite |
| GET /me/favorites | Family | Saved caregivers |
| POST /kyc/sessions | User | Consent-bound verification session |
| GET /kyc/sessions/:id | Owner | Session status |
| PUT, GET /kyc/sessions/:id/documents/:side | Owner | Save or preview an ID side |
| POST /kyc/sessions/:id/liveness | Owner | Start authorized capture |
| PUT /kyc/sessions/:id/liveness/capture | Owner | Complete the camera check |
| POST /kyc/sessions/:id/submit | Owner | Submit for review |
| DELETE /kyc/sessions/:id | Owner | Withdraw and delete |
| POST /integrations/identity/:provider/callback | Provider | Authenticated provider result |
| GET /me/verification | User | Own verification outcome |
| POST /me/credentials | Nanny | Submit private credential |
| GET /me/credentials | Nanny | Own credential status |
| POST /jobs | Family | Create job |
| GET /jobs | Nanny/family | Authorized job list |
| GET /jobs/:id | Authorized | Job detail |
| PATCH /jobs/:id | Owner | Edit open/draft job |
| POST /jobs/:id/close | Owner | Close job |
| POST /jobs/:id/applications | Nanny | Apply |
| GET /jobs/:id/applications | Owner | Review applicants |
| GET /me/applications | Nanny | Own applications |
| POST /applications/:id/offers | Participant | Propose terms |
| POST /offers/:id/assent | Participant | Assent to current terms |
| POST /applications/:id/accept | Family owner | Atomic booking acceptance |
| POST /applications/:id/shortlist | Family owner | Shortlist |
| POST /applications/:id/reject | Family owner | Reject |
| POST /applications/:id/withdraw | Nanny owner | Withdraw |
| GET /bookings | Participant | Own bookings |
| GET /bookings/:id | Participant | Booking detail |
| POST /bookings/:id/start | Participant | Start service |
| POST /bookings/:id/complete | Participant | Confirm completion |
| POST /bookings/:id/cancel | Participant | Request cancellation |
| PUT /bookings/:id/address | Family owner | Share private address |
| POST /bookings/:id/payments | Family owner | Record external payment |
| GET /bookings/:id/payments | Participant | Payment evidence/status |
| POST /payments/:id/recheck | Authorized | Queue read-only verification |
| POST /payments/:id/acknowledge | Nanny owner | Confirm receipt |
| POST /payments/:id/issues | Participant | Report issue |
| POST /integrations/payment/:provider/callback | Provider | Optional authorized verification result |
| GET /conversations | User | Own conversations |
| GET /conversations/:id/messages | Participant | Paginated history |
| POST /conversations/:id/messages | Participant | Send message |
| POST /messages/:id/read | Recipient | Read receipt |
| DELETE /messages/:id/visibility | Participant | Hide for self |
| GET /notifications | User | Own notifications |
| POST /notifications/:id/read | Owner | Mark read |
| POST /bookings/:id/review | Family owner | Review completed booking |
| GET /nannies/:id/reviews | Public | Published reviews |
| POST /reports | User | Safety/support report |
| PUT /me/blocks/:id | User | Block user |
| DELETE /me/blocks/:id | User | Unblock user |
| POST /me/privacy-requests | User | Data rights request |
| GET /admin/kyc | KYC permission | Review queue |
| GET /admin/kyc/:id | KYC permission | Audited evidence view |
| POST /admin/kyc/:id/decision | KYC permission | Reasoned decision |
| GET /admin/credentials | Credential permission | Queue |
| POST /admin/credentials/:id/decision | Credential permission | Approve/reject |
| GET /admin/payments | Payment permission | Evidence queue |
| POST /admin/payments/:id/decision | Payment permission | Evidence decision only |
| GET /admin/reports | Support permission | Report queue |
| POST /admin/reports/:id/resolve | Support permission | Document resolution |
| POST /admin/users/:id/suspend | Authorized admin | Suspend with reason |
| POST /admin/users/:id/restore | Authorized admin | Restore with reason |
| GET /admin/audit | Audit permission | Redacted audit events |
| POST /admin/roles | Super admin | Create role |
| PUT /admin/users/:id/roles | Super admin | Assign permissions |
| GET /health/live | Infrastructure | Process health |
| GET /health/ready | Infrastructure | Dependency readiness |

### 7.1 Representative request schemas

```json
{"role":"nanny","fullName":"Synthetic User","phone":"+251900000000","email":"demo@example.invalid","password":"example-only-passphrase"}
```

```json
{"title":"After-school care","careType":"after_school","childrenCount":1,"ageBrackets":["school_age"],"duties":["homework_help"],"approximateArea":"Bole","budgetMin":"500.00","budgetMax":"800.00","currency":"ETB","startAt":"2027-02-01T12:00:00Z","endAt":"2027-02-01T15:00:00Z"}
```

```json
{"offerId":"<uuid>","expectedVersion":2}
```

```json
{"provider":"external_demo","reference":"SYNTHETIC-REF-001","amount":"650.00","currency":"ETB","receiptObjectId":null}
```

```json
{"data":{"verificationStatus":"EVIDENCE_ACCEPTED","verificationSource":"manual","recipientAcknowledged":false,"providerVerified":false}}
```

Generate OpenAPI 3.1 from shared validated contracts; define full schemas, permission checks and errors for every route before its implementation. Provider endpoints and payloads are intentionally abstract until contracts are approved.

### 7.2 Socket.IO events

Client: `conversation:join`, `message:send`, `message:read`, `typing:start`, `typing:stop`. Server: `message:created`, `message:read`, `typing:changed`, `booking:updated`, `verification:updated`, `payment:updated`, `notification:created`. Authenticate handshake, validate every event, enforce room membership and recheck revocation. Typing events ephemeral; sensitive KYC/payment payloads never broadcast. Acknowledge sends with persisted message ID or structured error.

## 8. Business rules and matching

- Eligibility is a hard filter: adult identity, active account, valid required screening, availability and job-specific qualifications. Apply it before ranking and again at booking acceptance.
- Filter by approximate area, supported age group, budget/rate unit, schedule overlap and language. Never compare hourly rates directly with monthly budgets. Rank eligible candidates by transparent relevance, then stable ID for pagination; no ranking by sensitive identity attributes.
- A verified identity badge means only the specified identity checks passed. Credential badges identify the credential and validity; ratings reflect published reviews. Do not promise safety or use unvalidated trust-score formulas.
- Compute average rating as sum of published ratings divided by count, with zero reviews displayed as “New caregiver,” not zero stars. Update aggregate and review atomically.
- Reject negative amounts, invalid dates, reversed budget ranges, unsupported currency and incompatible schedule intervals. For overnight care use full timestamps. Preserve accepted terms and audit changes.
- Restrict exact addresses to confirmed participants with explicit sharing; remove access when no longer needed. Public job descriptions must not contain children's names, photos or medical details. Provide warnings and moderation for accidental disclosure.

## 9. UI/UX specification

### 9.1 Visual language

Proposed design tokens: primary #166534, soft green #DCFCE7, canvas #FAF9F6, text #172B25, warm accent #F3C98B. Validate contrast for each actual foreground/background combination. Use Inter or Plus Jakarta Sans with suitable Ethiopic font fallback. Use a 4/8px spacing system, 12–16px card radius, restrained shadows, consistent iconography and visible focus rings. Avoid excessive gradients, glass effects, animation and redundant text. Color is never the only status indicator.

### 9.2 Information architecture

| Experience | Main navigation | Screens |
|---|---|---|
| Guest | Home, Explore, How it works, Sign in | Landing, search, public caregiver profile, role selection |
| Family | Home, Explore, Bookings, Profile | Search/filter, saved caregivers, job editor, applications, offer detail, booking detail, payment evidence, review |
| Nanny | Home, Jobs, Bookings, Profile | Job feed, application, offer negotiation, availability, credentials, verification, payment acknowledgement |
| Shared | Header messages and notifications | Inbox, conversation, settings, support, privacy, report/block |
| Admin | Overview, Verification, Payments, Reports, Users | Queues, restricted detail, decision dialog, role management, audit |

### 9.3 Interaction requirements

- Guest discovery before signup; one primary CTA per screen. Explain why an account or verification is needed at the point of action.
- Onboarding: choose role → minimal account → phone OTP → profile basics → identity verification when required. Show progress and allow resuming; never request a business license.
- KYC: clear consent → ID front → ID back → liveness → submit → review result. Provide camera permission explanation, low-light/connection guidance, retry and accessible manual support. Do not store capture in browser cache.
- Search: filter chips, clear filters, mobile filter sheet, pagination, meaningful no-results state. Display rate units and distinct badges.
- Booking: summary of price, schedule, duties and cancellation terms before acceptance. Confirm destructive actions. Show status history.
- Payments: label “Record external payment,” not “Pay now.” Show independent verification and recipient acknowledgement separately. Explain when a reference cannot be verified.
- Use skeleton loaders for layout, progress for uploads/verification, inline errors and retry actions. Disable duplicate submissions; optimistic UI only for reversible low-risk actions (favorites/read status), never payment or identity decisions.
- Autofill and appropriate input modes; preserve non-sensitive drafts; no sensitive local storage. Support reduced motion, keyboard, screen reader, 44px touch targets, 200% zoom and 360px viewport. Avoid horizontal scrolling in core flows.
- PWA cache public shell/assets only; do not cache private API responses, identity documents or receipts. Show offline state and explicit retry; no silent offline booking/payment submission.
- Localize strings, pluralization, dates, ETB amounts and Ethiopic typography. Review translations with native speakers. Use plain language instead of KYC jargon in consumer UI.

## 10. Security, privacy and safeguarding

### 10.1 Threat model (STRIDE)

| Threat | Control | Verification |
|---|---|---|
| Spoofing | OTP, session binding, authorized liveness/face match, admin MFA | Replay and expired session tests |
| Tampering | Signed provider results, server-only decisions, immutable offers | Modified payload and stale offer tests |
| Repudiation | Reasoned audit events, booking history, consent version | Audit completeness tests |
| Information disclosure | Ownership guards, private storage, redaction, encryption | IDOR and public DTO tests |
| Denial of service | Rate limits, upload limits, queue quotas, timeouts | Load and abuse tests |
| Elevation of privilege | Deny-by-default RBAC, private admin provisioning | Permission matrix tests |

### 10.2 Controls

TLS 1.2+ with TLS 1.3 preferred; HTTPS/WSS only in production. Helmet/CSP, restricted CORS, CSRF protection, parameterized queries, strict schema validation and output encoding. Rate limit login/OTP, uploads, messages, search and provider calls. Use bounded uploads (proposed 10 MB), magic-byte/MIME checks, image re-encoding, malware scan for documents, random object keys and short-lived signed access. No public buckets for private evidence. Strip EXIF from public avatars. Encrypt sensitive fields with authenticated encryption and managed key rotation; separate lookup digests from ciphertext. Use keyed digest for low-entropy identity/reference deduplication rather than unsalted hashes. Protect secrets in environment/secret manager; never commit them.

Provider callbacks must validate authenticity using documented mechanisms, bind results to expected session/user, enforce expiry and deduplicate events. No client-reported success is authoritative. Redact logs, traces, analytics and crash reports. Audit privileged reads and decisions; alert on unusual access. Encrypt backups and test restore. Chat is encrypted in transit and at rest, not end-to-end encrypted if authorized moderation access is supported.

### 10.3 Privacy and retention

Collect only necessary claims; prefer provider references and outcomes to raw national IDs, facial templates or videos. No biometric capture reuse for training or marketing. Explain purpose, provider sharing, retention and withdrawal. Provide access/correction/deletion workflow and human review of disputed decisions. Restrict reviewer access to assigned purpose. Proposed retention defaults below require legal/provider approval before production:

| Data | Proposed handling |
|---|---|
| Raw biometric capture | Provider-managed ephemeral processing; no Mogzit retention by default |
| Temporary uploads | Delete abandoned uploads within 24 hours |
| Identity evidence | Delete unnecessary raw evidence after decision; retain minimal result while needed |
| Payment receipts | Restricted retention for verification/dispute period; propose 90 days after resolution |
| Chat | Propose 180 days after booking closure; limited documented safety/legal holds |
| Audit records | Propose 12 months, redacted and restricted |
| Backups | Propose rolling 30 days; deletion propagates through expiry |

No indefinite retention by default. Document legal holds, deletion exceptions and access history. Avoid child accounts and public child identifiers. Use age brackets instead of exact dates of birth for children. No live launch until adult eligibility, background screening, incident response and privacy policy are approved. Safety reports are independent of payment or review eligibility. Blocking prevents new contact but preserves necessary support channels. Provide clear guidance to contact appropriate local emergency services for immediate danger; Mogzit is not an emergency response service.

## 11. Non-functional requirements

| ID | Target | Measurement |
|---|---|---|
| NFR-01 | API p95 <250ms at 200 concurrent synthetic users, excluding external providers | k6 with documented workload |
| NFR-02 | Chat p95 delivery <500ms in controlled regional test | E2E timing |
| NFR-03 | External calls have explicit timeouts, bounded retries and unavailable states | Fault injection |
| NFR-04 | Initial public route JS target <300KB gzip; lazy-load admin/KYC | Build analyzer |
| NFR-05 | Core flows WCAG 2.2 AA target; 360px viewport | Automated and manual audit |
| NFR-06 | 99.5% monthly production availability target | Uptime monitoring |
| NFR-07 | RPO <=24h and RTO <=2h for pilot; tighten after capacity review | Restore drill |
| NFR-08 | No unauthorized sensitive access or duplicate accepted bookings/payment references in test suite | Security/concurrency tests |
| NFR-09 | Stateless API instances; shared Redis and DB; worker retries idempotent | Multi-instance test |
| NFR-10 | 80% branch coverage for critical domain services; all critical acceptance tests pass | CI coverage report |
| NFR-11 | No raw biometrics, credentials or tokens in logs/public responses | Automated redaction tests |
| NFR-12 | English, Amharic, Afaan Oromo core flows reviewed | Localization checklist |

Targets are proposed and must be benchmarked, not asserted as achieved.

## 12. System requirements and deployment

### 12.1 Client and compute

Support current mainstream mobile/desktop browsers with camera access over HTTPS for verification. Provide fallback support for incompatible devices. Design for intermittent 3G/4G. Initial sizing estimates: development 4 CPU/8 GB RAM; staging 2 vCPU/4 GB; pilot 4 vCPU/8 GB plus private storage and backups. Measure worker/provider load before scaling. Separate environments, credentials, storage and databases. No production personal data in development or public repository.

### 12.2 Network topology

```mermaid
flowchart LR
 C[Browser] -->|443 HTTPS/WSS| N[Nginx]
 N -->|private 4000| A[API]
 N --> F[Static web build]
 A --> D[(Private PostgreSQL 5432)]
 A --> R[(Private Redis 6379)]
 R --> W[Worker]
 W --> D
 W --> P[Authorized providers via HTTPS]
 A --> S[Private storage]
```

Expose only HTTPS and restricted administrative SSH; redirect HTTP to HTTPS. DB/Redis private, least-privilege service accounts, firewall and automated certificate renewal. Separate worker process with resource limits. Native local setup is supported; optional Compose services: web, api, worker, postgres, redis. Production process supervision, health checks and graceful shutdown required.

### 12.3 Configuration

```dotenv
NODE_ENV=development
PORT=4000
APP_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/mogzit
REDIS_URL=redis://localhost:6379
JWT_SIGNING_KEY=REPLACE_IN_LOCAL_ENV
KYC_ENCRYPTION_KEY=REPLACE_IN_LOCAL_ENV
PII_KEY_REFERENCE=REPLACE_IN_LOCAL_ENV
IDENTITY_PROVIDER=mock
LIVENESS_PROVIDER=mock
PAYMENT_VERIFIER=mock
OTP_PROVIDER=mock # or whatsapp, with WHATSAPP_* credentials
STORAGE_DRIVER=local_private
```

Provider credentials, webhook secrets, object storage credentials and key references added only after provider selection. Startup validates config and refuses mock providers in production. A separate demo environment must be visibly labeled synthetic. `.env.example` contains placeholders only.

### 12.4 Git and CI/CD

Protected main; short-lived `feat/`, `fix/`, `docs/` branches; pull requests with issue IDs, review, tests and screenshots where relevant. Every member contributes meaningful work under own account. CI: install locked dependencies → lint/typecheck → unit/integration tests → build → dependency/secret scan → E2E staging → approved deploy. Migration review and backup before deploy; use backward-compatible migrations and documented rollback. Public capstone repository contains no private records, secrets or production configuration.

### 12.5 Operations

Structured redacted logs, request IDs, uptime, API latency, error rates, queue depth, provider failure rates and storage metrics. Alert on unusual privileged access and repeated verification failures. Daily encrypted DB backups, periodic restore drill, incident response runbook and key rotation. Provide README for native setup, seed synthetic data, migrations, running web/API/worker and tests. Exact package scripts finalized with scaffold; do not claim they exist before implementation.

## 13. Verification and validation

Use unit tests for pure rules, integration tests against isolated PostgreSQL/Redis, provider contract tests using synthetic fixtures, E2E browser tests, security tests, accessibility checks and load tests. Test both happy path and negative cases. Mock tests do not prove live provider performance or biometric accuracy.

| Test ID | Requirement mapping | Acceptance scenario |
|---|---|---|
| T01 | AUTH-01–06 | Role isolation, OTP expiry/reuse, refresh rotation, logout, guest discovery |
| T02 | PROF-01–04 | Own profile edit, invalid rates, private field exclusion |
| T03 | KYC-01–09 | Consent, signed/bound result, expired/replayed result, mismatch, duplicate, unavailable, manual exception, revocation |
| T04 | VET-01–04 | Credential expiry/rejection blocks eligible production booking; badge source accurate |
| T05 | DISC-01–03 | Filters, pagination, rate units, no private data |
| T06 | JOB-01–03 | Invalid dates/budget, ownership, hidden exact address |
| T07 | APP-01–04 | Duplicate application, stale offer, competing acceptance, mutual assent |
| T08 | BOOK-01–05 | Concurrent overlap rejection, completion disagreement, cancellation, address authorization |
| T09 | PAY-01–06 | Duplicate reference, amount/recipient mismatch, receipt-only label, acknowledgement, provider outage, partial payments, dispute |
| T10 | CHAT-01–04 | Unauthorized room, dedupe, reconnect, blocking, retention |
| T11 | NOT-01–02 | Correct recipient, safe payload, read status |
| T12 | REV-01–03 | Ineligible review, duplicate review, aggregate update, moderation |
| T13 | SAFE-01–04 | Report without payment, suspension, badge wording, emergency contact privacy |
| T14 | ADMIN-01–04 | Least privilege, reviewer decision reason, audit redaction |
| T15 | PRIV-01–02 | Data rights, evidence expiration, legal hold and access controls |
| T16 | UX-01–03 | Mobile, keyboard, screen reader, offline/retry, localization |
| T17 | NFR-01–12 | Load, performance, restore, availability monitoring, security and coverage evidence |

### 13.1 Release acceptance criteria

- All must-have requirements demonstrated or explicitly identified as production-gated mock integrations; no hidden incomplete critical flows.
- No unresolved critical/high security or safeguarding defects; critical negative tests pass.
- End-to-end synthetic demo runs from registration to review with separate payment evidence and identity statuses.
- No funds moved and no business-license onboarding fields/routes.
- Provider integration authorization and legal/safeguarding review completed before real-world launch; production cannot accept mock outcomes.
- Accessible responsive UI, tested recovery states, documented API and setup, reviewed migrations, restore drill and traceability evidence.

## 14. Implementation roadmap and capstone alignment

The university guide requires 7–10 members from the same department/section, a maximum 20-page PAD (27%), public repository (28%), and 10–15 minute demonstration video (45%). At least three advanced technical domains must be articulated. The registration deadline shown in the supplied form was October 23, 2026; confirm registration and actual submission dates with the supervisor. This SRS is not the 20-page PAD.

| Phase | Deliverable | Exit criteria |
|---|---|---|
| 0 | Team roles, requirements, ADRs, repository, design system | Scope approved; provider feasibility tracked |
| 1 | Auth, RBAC, profiles | Role and session tests pass |
| 2 | Fayda/liveness adapters, consent, screening | Synthetic KYC and reviewer flows pass |
| 3 | Discovery, jobs, applications | Search and negotiation E2E pass |
| 4 | Booking lifecycle | Concurrent acceptance/overlap tests pass |
| 5 | Chat, notifications | Authorization and reconnect tests pass |
| 6 | Payment verification | Evidence, provider mock, acknowledgement and dispute tests pass |
| 7 | Reviews, moderation, privacy | Safety and data rights flows pass |
| 8 | Hardening, accessibility, deployment | Release gates and test evidence reviewed |
| 9 | PAD, demonstration and defense | All members explain their contributions |

Suggested technical synthesis: software architecture (modular boundaries, event-driven workers); data/algorithms (normalization, transactions, matching); security (STRIDE, RBAC, cryptography); QA (TDD, integration, coverage); concurrency (race-safe booking and idempotent workers); ethics (biometric privacy and safeguarding). Integration of a biometric provider is not original ML research. Demonstrate formal state invariants and explain tradeoffs.

### 14.1 Team working agreement

Assign coordinator, project manager/Scrum Master, lead architect, QA lead and documentation specialist as required by the guide; distribute frontend/backend/security/DevOps tasks across actual members. Each issue contains requirement IDs, acceptance criteria, design reference, tests and reviewer. Definition of done: implemented end-to-end, validated, accessible, documented, tested, reviewed and merged. AI-generated code must be understood, reviewed and credited according to academic rules. Maintain ADRs, weekly progress, risk register and contribution evidence.

### 14.2 Risk register

| Risk | Mitigation | Owner role |
|---|---|---|
| Fayda access unavailable | Confirm early; synthetic adapter; no false live claims | Architect/coordinator |
| Biometric provider errors or bias | Calibrate, test, human review, minimize retention | Security/QA |
| Direct payment API unavailable | Evidence review and acknowledgement with honest labels | Backend lead |
| Child safety incident | Screening, reporting, response protocol, launch gate | Support/supervisor |
| Scope creep | Prioritize complete core journey; defer optional capabilities | Project manager |
| Privacy breach | Minimize data, private storage, access audit, incident plan | Security lead |
| Unequal contribution | Issue ownership, PR reviews, individual demo segments | Coordinator |
| Slow connectivity | Lightweight PWA, retry, low-bandwidth design | Frontend lead |

## 15. Open decisions and change control

1. Confirm the legal basis for collecting Fayda ID images and matching against the ID portrait, and how to detect duplicate identities without a Fayda integration.
2. Select authorized liveness/face-match provider and approve thresholds, accessibility and privacy terms.
3. Confirm which payment providers support authorized read-only verification of external direct payments; do not assume Chapa or Telebirr supports it.
4. Approve caregiver screening policy, adult age threshold (proposed 18+), incident escalation, retention and legal obligations.
5. Approve visual identity, language rollout, deployment budget, team roster and actual deadlines.
6. Confirm whether optional favorites, references, push notifications and emergency contacts fit capstone time.

Changes require an issue/ADR, impact review, updated requirement IDs and tests, and team approval. This revision intentionally removes v1's 10% commission, Chapa checkout/payout settlement, automatic refunds, opaque trust scoring and permanent chat retention. It replaces OCR-first identity checks with authorized Fayda and biometric verification, preserving manual exception review and caregiver credential checks. The payment-verification-only interpretation, modular architecture, proposed targets and design tokens are explicit recommendations pending team approval. No external provider has been verified or contracted by this document.
