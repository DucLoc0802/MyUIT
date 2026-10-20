# Authentication and profile handoff

## 1. Purpose

Provide email/password sessions and optional academic identity without requiring a student ID. Implement independently in Spring Boot; no Java source is provided.

## 2. User stories

Register, log in, reopen an authenticated browser, edit display name, and log out. Calendar/goals require no university information.

## 3. Business rules

Trim/lowercase emails before uniqueness checks. Password length 12–128. Display name 1–60 trimmed characters. A session expires after 14 days. Password recovery is unavailable until a real delivery provider and reset-token flow exist.

## 4. Entities

User: UUID, email, displayName, passwordHash, IANA timezone, optional academicProfile JSON, creation timestamp. Session: SHA-256 token hash, user FK, random CSRF token, expiration.

## 5. Relationships

User has many sessions; deletion cascades. Email is unique. Index sessions by owner and expiration. See Prisma schema and migration for actual PostgreSQL columns.

## 6. Endpoints

`POST /api/v1/auth/register` (201), `POST /auth/login` (200), `GET /auth/session` (200), `POST /auth/logout` (204), `GET/PATCH /users/me` (200). All prefixes are `/api/v1`.

## 7. Request examples

Register: `{"displayName":"Minh","email":"minh@example.com","password":"a-long-example-password"}`. Login omits displayName. Profile PATCH accepts displayName/timezone; academic profile data uses its dedicated endpoint and is optional.

## 8. Responses

Auth returns `{"user":{"id":"<uuid>","email":"minh@example.com","displayName":"Minh","timezone":"Asia/Ho_Chi_Minh","academicProfile":false},"csrfToken":"<random token>"}` and sets an HttpOnly session cookie. Never return password hashes or raw stored session hashes. GET/PATCH profile returns the user object.

## 9. Validation

Reject unknown fields and unsupported nulls with 422. Validate IANA timezones. Unique email collisions are 409; generic login failure is 401. Malformed JSON is 400.

## 10. Error scenarios

Missing/expired session =>401. Missing/wrong CSRF =>403. Unapproved browser origin =>403. Throttled login =>429. Login never distinguishes a wrong password from an unknown email.

## 11. Security

Use a standard password KDF: the reference uses Node scrypt with random 16-byte salts and explicit N=131072, r=8, p=1, 64-byte keys and a 256 MiB max-memory guard, following [OWASP's password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). It stores versioned cost parameters; earlier local default-cost hashes are verified and upgraded on successful login. Java may use an established adaptive password encoder; hash format need not match because development databases are separate. Generate 256-bit opaque tokens, store only SHA-256 token hashes. Cookie is HttpOnly, SameSite=Lax, path `/api/v1`, Secure in production. Every authenticated mutation compares the session's CSRF token to `X-CSRF-Token`. Cross-origin mutation requests are rejected. Limit login/register attempts; the reference limiter is process-local and assumes one instance. Do not expose PostgreSQL outside localhost or enable proxy trust indiscriminately.

## 12. Edge cases

Case-equivalent emails collide. Logout revokes the selected session. Expired sessions are unusable and cleaned for that user when creating another session. No sliding expiry or global logout is implemented. Browser cookie/token state must be refreshed through session GET; do not persist credentials in local storage.

## 13. Required tests

See `backend/test/api.integration.ts`: strong password hashing, legacy-hash upgrade, normalized login, session revocation/expiry, CSRF/origin, cross-owner denial and login throttling. Maintain equivalent cases for both implementations.

## 14. Decisions

Opaque revocable database sessions fit this modular monolith. Browser uses Next.js same-origin rewrites to NestJS. No JWT refresh complexity, mail provider or third-party identity dependency.

## 15. Acceptance

The same browser cookie/CSRF request sequence succeeds against Java. Anonymous/private-cross-owner reads never reveal private resources. No academic profile is required to register. Use generated OpenAPI for exact current field shapes.
