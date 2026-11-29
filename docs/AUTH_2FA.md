# Admin authentication & two-factor (2FA)

Two-factor authentication is **mandatory** for the admin panel. A session
(NextAuth JWT cookie) is only ever issued after a verified second factor.

## Flow

```
POST /api/auth/mfa/login {email,password}
  ├─ bad credentials / inactive / non-admin → 401 "Invalid email or password." (identical; bcrypt always runs)
  └─ ok → login challenge (HttpOnly cookie mfa_login, 10 min)
       ├─ method=email → OTP emailed (5 min, single use)
       ├─ method=totp  → ask for authenticator code
       └─ no 2FA yet   → mandatory enrollment: OTP emailed to prove the mailbox
POST /api/auth/mfa/verify {type: otp|totp|recovery, code}
  ├─ enrolled → challenge verified
  └─ enrolling → mailbox proven → POST /api/auth/mfa/enroll {method}
                    ├─ email → 2FA on, recovery codes shown once, verified
                    └─ totp  → QR/manual key → POST /api/auth/mfa/enroll/confirm {code} → 2FA on, codes, verified
signIn("credentials")  →  authorize() redeems the *verified* challenge once  →  session (sv, mfa:true, authTime)
POST /api/auth/mfa/resend  — new OTP (old one dies), 60 s cooldown, max 5 sends/challenge
```

`authorize()` never sees a password. It accepts only a verified `login` or
`reissue` challenge from its cookie, consumed atomically (verified → consumed).

## Settings (`/admin/settings` → Security)

All under `/api/admin/security/2fa/*`, behind `withAdminAuth` + strict same-origin check.

| Route | Needs | Effect |
|---|---|---|
| `GET /` | session | status only (never secrets/codes) |
| `POST /step-up` `{password}` | session | creates step-up, emails OTP if method=email |
| `POST /step-up/verify` `{type,code}` | step-up | step-up verified (5 min, single use) |
| `POST /step-up/resend` | step-up | new email code |
| `POST /enroll` `{method}` | verified step-up (consumed) | TOTP: QR + key; email: code sent |
| `POST /enroll/verify` `{code}` | enroll challenge | switch method, `sessionVersion++`, reissue cookie for this browser |
| `POST /enroll/resend` | enroll challenge | new email code |
| `POST /recovery-codes` | verified step-up (consumed) | new 10 codes, old ones invalid |
| `POST /disable` | verified step-up + `ALLOW_ADMIN_2FA_DISABLE=true` | wipe 2FA, revoke all sessions (re-enroll next sign-in) |

## Storage

- `users.twoFactor`: `enabled`, `method`, `totpSecretEnc` (AES-256-GCM, AAD = user id), `totpLastStep` (replay guard), `recoveryCodes[{hash, usedAt}]` (HMAC-SHA256, user-bound), timestamps. Secret fields are `select: false` and stripped from `toJSON`.
- `users.sessionVersion`: every JWT carries `sv`; mismatch ⇒ revoked (`jwt` callback, ≤30 s cache, invalidated in-process on change).
- `authchallenges`: one doc per challenge; cookie holds a 256-bit random token, DB holds its SHA-256. OTP stored as HMAC bound to the challenge id. `attempts`/`maxAttempts` (5), `sendCount`, UA hash binding, TTL index on `expiresAt`.

## Keys

`MFA_ENCRYPTION_KEY` (32 bytes base64, `openssl rand -base64 32`) lives only in the environment. HKDF derives separate encryption and MAC keys. Missing/invalid key ⇒ every 2FA route returns 503 and nobody can sign in (fail closed).

Rotating the key invalidates every TOTP secret, recovery code and live OTP. After rotating, run `npm run reset-admin-2fa -- <email>` and re-enroll at next sign-in.

## Sessions

- JWT, 24 h max age, rolling refresh every hour, plus an **absolute** 24 h cap from `authTime`.
- Cookies: NextAuth session cookie HttpOnly + SameSite=Lax (+ Secure/`__Secure-` on https). Challenge cookies HttpOnly + SameSite=Strict + Secure/`__Host-` in production.
- Revocation triggers: deactivation, deletion, password change, `sessionVersion` bump (2FA enabled/switched/disabled), missing `mfa`/`sv`/`authTime` claims.

## Rate limits (in-memory, single process)

| Bucket | Limit |
|---|---|
| password, per IP+email | 5 / 15 min, then 15 min block |
| password, per IP | 20 / h |
| code verify, per user | 10 / 15 min, then 15 min block |
| code verify, per IP | 30 / 15 min |
| email sends, per user | 10 / h (+ per-challenge 60 s cooldown, 5 max) |
| step-up / enroll / regenerate / disable, per user | 10 / h |
| per challenge | 5 wrong codes ⇒ locked, start again |

## Recovery

- Recovery codes: 10 × `XXXXX-XXXXX`, shown once, single use, usable at login and step-up.
- Lost everything: `npm run reset-admin-2fa -- <email>` on the server (needs DB access). Clears 2FA and revokes sessions; next sign-in forces enrollment starting with an email code. There is no other bypass.

## Tests

`tests/mfa.unit.test.ts`, `tests/mfa.login.test.ts`, `tests/mfa.settings.test.ts`, `tests/auth-session.test.ts`.
