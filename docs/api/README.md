# API docs

OpenAPI output will live here (roadmap F-04).

## Registration (AUTH-01, AUTH-02)

Schemas: `packages/contracts/src/auth.ts`. All routes are public and under `/api/v1`.

| Route                              | Body                                               | Success                                                                |
| ---------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| `POST /auth/register`              | `role`, `name`, `phone`, `password`, `acceptTerms` | 202 `{challengeId, maskedPhone, expiresInSeconds, resendAfterSeconds}` |
| `POST /auth/otp/resend` or `/send` | `challengeId`                                      | 202, same shape; the previous code stops working                       |
| `POST /auth/otp/verify`            | `challengeId`, `code`                              | 200 `{verified: true}`; no session is created                          |

Errors: 422 invalid input or code, 404 expired or used challenge, 429 throttled, 503 store down.

- The account is created only on successful verification.
- `acceptTerms` must be true. Verification stores `terms` and `privacy` rows in `consents`,
  dated when the form was submitted. Notice text is still pending (`draft-1`).
- Registration sends the first code. `POST /auth/otp/send` is an alias of `resend` (SRS 7).
- The web flow is `/register`, `/register/verify`, then `/onboarding`.
- Codes are delivered only through WhatsApp. Delivery is not awaited, so a provider failure is
  logged (status and Meta error code) and the user can resend.
- A number that already has an account gets the same response and no message.
- Codes last 5 minutes with 5 attempts each; challenges last 30 minutes.
- Per number: one send a minute, 5 an hour. Per IP and action: 30 requests an hour.
- Throttle counters and challenges live in Redis. Behind a proxy, set Express `trust proxy`
  before relying on the IP limit (roadmap F-07).
- Email is not collected: there is no email verification channel yet.
- `encrypted_phone` stays empty until managed encryption keys exist (roadmap F-02).
- `OTP_PROVIDER=mock` sends nothing. In `NODE_ENV=development` only, it prints the code to the
  API log.

## Password recovery (AUTH-04)

| Route                        | Body                                        | Success                                         |
| ---------------------------- | ------------------------------------------- | ----------------------------------------------- |
| `POST /auth/password/forgot` | `phone`                                     | 202 challenge, whether or not an account exists |
| `POST /auth/password/resend` | `challengeId`                               | 202 replacement challenge                       |
| `POST /auth/password/verify` | `challengeId`, `code`                       | 200 short-lived reset authorization             |
| `POST /auth/password/reset`  | `resetToken`, `password`, `confirmPassword` | 200 `{reset: true}`                             |

- Only active accounts with a verified phone can complete recovery.
- A successful reset revokes every session; codes and reset authorization are single-use.
- Recovery codes are purpose-specific and cannot be used to verify a registration.

### WhatsApp setup

Set `OTP_PROVIDER=whatsapp` and the `WHATSAPP_*` variables in `.env.example`. The template must
be an approved Meta **authentication** template with a copy-code button, in the configured
language. Use a long-lived system-user token with `whatsapp_business_messaging` permission.

## Sessions (AUTH-03)

All routes are under `/api/v1`. The `POST` routes below require an `Origin` header equal to
`APP_ORIGIN` (CSRF protection), so the web app and API must be served from the same site.

| Route                   | Needs               | Result                                                                                                                                         |
| ----------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/login`      | `phone`, `password` | 200 `{status: "authenticated", accessToken, expiresInSeconds, user}` and the refresh cookie, or `{status: "verification_required", challenge}` |
| `POST /auth/refresh`    | refresh cookie      | 200 `{accessToken, expiresInSeconds, user}` and a new refresh cookie                                                                           |
| `POST /auth/logout`     | refresh cookie      | 200; ends this sign-in                                                                                                                         |
| `POST /auth/logout-all` | access token        | 200; ends every sign-in of the account                                                                                                         |

- Send the access token as `Authorization: Bearer …`. It lasts 15 minutes and is kept in memory.
- The refresh cookie is `HttpOnly`, `SameSite=Strict`, limited to `/api/v1/auth`, and `Secure`
  in production. The database stores only its hash.
- A sign-in lasts 7 days at most. Each refresh token works once: a second use ends the sign-in.
- Every authenticated request checks that the session is live and reads the role from the database.
- Limits per 15 minutes: 5 attempts per number and address, 10 per number, 50 per address.
