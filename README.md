# Polaris Backend (NestJS)

Lightweight, local-first REST API for **Polaris**—a laboratory resource and assignment request management system designed for institutional (school) deployment without mandatory third-party cloud dependencies.

## Tech Stack

- **Framework:** [NestJS](https://nestjs.com/) (TypeScript)

- **Database & ORM:** PostgreSQL + [Prisma](https://www.prisma.io/)

- **Background Queue:** [`pgmq`](https://github.com/tembo-io/pgmq) (PostgreSQL-native message queue via `pg.Pool`)

- **Email Delivery:** `nodemailer` (Mailpit for local dev, Gmail SMTP / App Password for production)

- **Authentication:**

  - Local email/password (`bcryptjs`)

  - Google OAuth2 / OIDC with PKCE (`google-auth-library`)

  - Stateless JWT access tokens (`@nestjs/jwt`)

- **API Docs:** Swagger (`@nestjs/swagger`)

## Architecture Overview

1. **Stateless API with JWT Auth**

   - `cookie-parser` middleware is enabled globally (used for Google OAuth state validation).

   - `POST /auth/login`, `POST /auth/register`, and `POST /auth/google/exchange` issue a JWT `access_token` returned in the JSON body.

   - Protected routes validate the Bearer JWT via `AuthGuard`.

2. **Transactional Background Notifications (`pgmq`)**

   - Domain services (such as assignment request creation) enqueue email jobs _after_ Prisma `$transaction` commits, using a deterministic `dedupeKey` for idempotency.

   - `EmailNotificationWorker` (registered in `MailModule` providers) polls `EMAIL_NOTIFICATIONS_QUEUE`, sends emails via `MailService` (`nodemailer`), and relies on `pgmq` visibility timeouts for retries.

   - Notifications are currently scoped to **admin-only alerts** (e.g., `ASSIGNMENT_CREATED` with requester name, resources/quantities, purpose, `neededByDate`, and `returnDate`) to stay comfortably within free-tier email quotas.

3. **Google OAuth2 / OIDC Flow**

   - `GET /auth/google` generates a PKCE `code_verifier`/`code_challenge`, `state`, and `nonce`, stores `state` in an `HttpOnly` cookie, and redirects to Google.

   - `GET /auth/google/callback` verifies state/nonce/ID token, links or creates the user (defaulting to `LAB_MEMBER`), and redirects to the frontend with a 60s single-use `exchangeCode`.

   - `POST /auth/google/exchange` trades the `exchangeCode` for the `access_token`.

## Key Endpoints

### Auth (`/auth`)

| Method | Endpoint         | Description                                                |
| ------ | ---------------- | ---------------------------------------------------------- |
| `POST` | `/auth/register` | Register a new user and return `access_token`              |
| `POST` | `/auth/login`    | Authenticate with email/password and return `access_token` |
| `GET`  | `/auth/profile`  | Get authenticated user profile (`AuthGuard`, Bearer JWT)   |

### Google OAuth (`/auth/google`)

| Method | Endpoint                | Description                                                       |
| ------ | ----------------------- | ----------------------------------------------------------------- |
| `GET`  | `/auth/google`          | Redirect to Google OIDC consent screen                            |
| `GET`  | `/auth/google/callback` | Handle Google callback and redirect with single-use exchange code |
| `POST` | `/auth/google/exchange` | Exchange single-use code for `access_token`                       |

## Environment Variables

Create a `.env` file in the project root:

```
# Server & Frontend
NODE_ENV=development
PORT=3000
FRONTEND_URL=http://localhost:3001

# Database (PostgreSQL + pgmq)
DATABASE_URL="postgresql://user:password@localhost:5432/polaris?schema=public"

# JWT
JWT_SECRET="your-strong-secret"

# Google OAuth2 / OIDC
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GOOGLE_CALLBACK_URL="http://localhost:3000/auth/google/callback"

# Mail (Dev: Mailpit | Prod: Gmail SMTP / Workspace App Password)
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
MAIL_FROM="Polaris <no-reply@polaris.local>"
ADMIN_NOTIFICATION_EMAIL=admin@your-school.edu

```

> **Production Email Note (Google Workspace / Gmail):**
> Enable 2-Step Verification on the sending account, generate a 16-character **App Password**, and set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`. If your institution disables App Passwords by policy, swap in a free-tier transactional SMTP relay (e.g., Brevo or Resend) with no code changes.

## Getting Started

```
# 1. Install dependencies
npm install

# 2. Run Prisma migrations and generate client
npx prisma migrate dev

# 3. Start local Mailpit (example via Docker) for email testing
# UI: http://localhost:8025 | SMTP: localhost:1025
docker run -d --name mailpit -p 8025:8025 -p 1025:1025 axllent/mailpit

# 4. Run the NestJS dev server
npm run start:dev

```

## Roadmap

- **Local Image Storage:** Store user avatars and `ResourceModel` images on a local mounted volume served via NestJS (no external S3).

- **Two-Stage Approval Flow:** Support `INTERN` requests (`PENDING_SUPERVISOR` → `PENDING_DIRECTOR` → `APPROVED`/`REJECTED`) alongside direct `LAB_MEMBER` requests.

## Dev Notes

-[x] verify this works: @IsEnum(ResourceModelTrackingType) on create-resource DTO: it works

- add the logger service to log errors from services
- add a unique constraint for names of resourceModels
- frontend must provide a way to add serialized and bulk stock units directly (not through creating a new resourceModel or a new acquisition, directly)
- add unique constraint on serial number cols for serialized and bulk units
- [x] [SOLVED] GET /resourses endpoint does not return certain data needed by frontend: total units, available units
- [x] [SOLVED] GET http://localhost:3000/assignment-requests?status=PENDIN we tried this (PENDIN instead of PENDING) and the server sent a 500 error
- [] test the review method again first before continuing
- [] resourceModel or serial/bulk stocks should have imgs that display the equipment, and the users also. search about that (we have the idea of storing the imgs as blob directly in postgresql and serving them from there)

- [x] `GET /assignment-requests` should be for ADMIN only. for normal users, a new endpoint `GET /assignment-requests/me`
- [x] we should update `assignmentsService.findOne` to verify:
  - if role = 'ADMIN', return as before
  - if role = 'LAB_MEMBER' and the user created that assignment request, return as usual, else it is a forbidden response

### What To Do If You changed `nest-cli.json`

you may do this to modify OpenAPI/Swagger options. For the change to take effect:

1. close the dev server (or the usual server if in prod env)
2. delete `/dist` folder
3. run `pnpm build` to build the app again
4. start the dev server again
