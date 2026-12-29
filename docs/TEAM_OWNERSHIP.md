# Team ownership

Owners are accountable for API, contracts, UI and tests of their area. This map is a
proposal; change it by pull request.

| Member       | Area                                      | API modules                                          | Web features                    | SRS IDs                                             |
| ------------ | ----------------------------------------- | ---------------------------------------------------- | ------------------------------- | --------------------------------------------------- |
| mroxygen2024 | Architecture, integration, DevOps         | health, shared middleware, adapters, workers, Prisma | shell, components/ui, lib, i18n | NFR, 12, 3                                          |
| fahmi551     | Authentication, authorization             | auth                                                 | auth                            | AUTH-01–06, ADMIN-01 guard                          |
| mineme3      | Fayda KYC, face match, liveness           | kyc                                                  | kyc (create)                    | KYC-01–09                                           |
| oii-233      | Family experience, discovery              | profiles (family), discovery                         | family, discovery               | PROF-01, PROF-04, DISC-01–03                        |
| mikii-john   | Nanny experience, jobs, applications      | profiles (nanny), jobs, applications                 | nanny, jobs                     | PROF-02–03, JOB-01–03, APP-01–04, VET-01 submission |
| galo19pr     | Bookings, messaging, payment verification | bookings, messaging, payments, notifications         | bookings, messaging (create)    | BOOK, PAY, CHAT, NOT                                |
| yumna08      | Administration, reviews, safety, QA       | admin, vetting, reviews, safety, privacy             | admin                           | VET-02–04, REV, SAFE, ADMIN, PRIV                   |

## Assignments to confirm

The brief did not name an owner for vetting, notifications, privacy or profiles; they are
assigned above to the nearest area.

## Shared boundaries

- Domain owners own their reviewer APIs (KYC: mineme3, payments: galo19pr); yumna08 owns the
  admin shell, queues UI, roles and audit.
- `profiles` is shared: oii-233 owns family files, mikii-john nanny files.
- Jobs screens for both families and nannies live in `features/jobs` (mikii-john).
