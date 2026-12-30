# API docs

OpenAPI output will live here (roadmap F-04).

## Registration (AUTH-01, AUTH-02)

Schemas: `packages/contracts/src/auth.ts`. All routes are public and under `/api/v1`.

| Route                   | Body                                               | Success                                                   |
| ----------------------- | -------------------------------------------------- | --------------------------------------------------------- |
| `POST /auth/register`   | `role`, `name`, `phone`, `password`, `acceptTerms` | 202 `{challengeId, expiresInSeconds, resendAfterSeconds}` |
| `POST /auth/otp/send`   | `challengeId`                                      | 202, same shape; the previous code stops working          |
| `POST /auth/otp/verify` | `challengeId`, `code`                              | 200 `{verified: true}`; no session is created             |

Errors: 422 invalid input or code, 404 expired or used challenge, 429 throttled, 503 store down.

- The account is created only on successful verification.
- `acceptTerms` must be true. Verification stores `terms` and `privacy` rows in `consents`,
  dated when the form was submitted. Notice text is still pending (`draft-1`).
- The web flow is `/register`, then `/register/verify`.
- A number that already has an account gets the same response and no message.
- Codes last 5 minutes with 5 attempts each; challenges last 30 minutes.
- Per number: one send a minute, 5 an hour. Per IP and action: 30 requests an hour.
- Throttle counters and challenges live in Redis. Behind a proxy, set Express `trust proxy`
  before relying on the IP limit (roadmap F-07).
- Email is not collected: there is no email verification channel yet.
- `encrypted_phone` stays empty until managed encryption keys exist (roadmap F-02).
- The mock OTP sender keeps codes in memory and never prints them.
