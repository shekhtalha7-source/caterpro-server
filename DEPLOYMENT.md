# CaterPro Server — Deployment & Operations Guide

Backend: Express 5 + TypeScript (ESM) + MongoDB native driver.
Local dev entry: `src/server.ts` · Vercel serverless entry: `api/index.ts`.

---

## 1. Environment variables

Copy `.env.example` to `.env` and fill in real values. **Never commit `.env`** (it is gitignored).

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | no (8000) | Local dev server port |
| `NODE_ENV` | yes | `development` / `production` |
| `CLIENT_URL` | **yes** | Exact frontend origin for CORS (no wildcard in production) |
| `MONGODB_URI` | **yes** | MongoDB connection string (`MONGODB_URL` accepted as legacy fallback) |
| `DB_NAME` | no (`caterpro`) | Database name |
| `JWT_SECRET` | **yes** | JWT signing secret — generate with `openssl rand -hex 32` |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | no | SSLCommerz gateway (returns 503 until set) |
| `STRIPE_SECRET_KEY` | no | Stripe gateway (returns 503 until set) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | seeding only | Read **only** by `npm run seed:admin`; the server never reads them |

**Validation:** `validateEnv()` runs at server startup (`src/server.ts`).
- Production: missing `MONGODB_URI`, `JWT_SECRET`, or `CLIENT_URL` → **throws** with `Missing required environment variables: ...` and the process exits.
- Development: same message printed as a warning so the server can still run.

---

## 2. One-time admin bootstrap

There is **no public admin registration**. `POST /api/users` can only create
`customer` and `cateringManager` accounts — never `admin`.

### First admin (one-time, trusted seeding)

```powershell
# 1. Set the credentials (in .env or as environment variables)
$env:SEED_ADMIN_EMAIL = "you@example.com"
$env:SEED_ADMIN_PASSWORD = "a-strong-password-at-least-8-chars"

# 2. Run the seed once
npm run seed:admin
```

- The script **refuses to run if any admin already exists** — it can only create the *first* admin.
- It hashes the password with bcrypt (10 rounds) and creates `{ role: "admin", isApproved: true, isActive: true }`.
- Against production Atlas: point `MONGODB_URI` at the Atlas URI, run once from your machine.

**Alternative (documented, not code):** insert the first admin directly with `mongosh`
against the `users` collection. The script is preferred because it produces a correct
bcrypt hash — a raw plaintext password in the DB will not work.

### Additional admins

An existing admin calls:

```
PATCH /api/users/:id/role   { "role": "admin" }     (Authorization: Bearer <admin token>)
```

Guards: you cannot change your own role, so the last admin can never demote themselves.

---

## 3. Authentication model (Bearer JWT)

- **Register** `POST /api/auth/register` → always creates a **customer**, auto-logs-in,
  returns `{ user, token }`. A `role` of anything except `customer` is rejected (400).
- **Login** `POST /api/auth/login` → returns `{ user, token }`.
  - Unknown email and wrong password produce the **identical** 401 message:
    `"Invalid email or password"` (no account enumeration).
  - Order of checks: password first → then `isActive` → then manager approval.
    - Suspended → `403 "Your account has been suspended"`
    - Unapproved catering manager → `403 "Your account is awaiting admin approval"`
- **Token**: JWT `{ id, role }`, 7-day expiry, sent as `Authorization: Bearer <token>`.
- **`authenticate` middleware** verifies the signature **and** reloads the user from DB:
  - user deleted → 401 · `isActive === false` → 403
  - `req.user.role` comes from the **database**, so role changes and suspensions apply
    immediately — no need to wait for token expiry. (Cost: one indexed `findOne` per
    protected request.)
- **Roles**: `customer` < `cateringManager` < `admin`, enforced by `authorize(...)`.

### Approval vs suspension (two separate flags)

| Flag | Meaning | Who sets it |
|---|---|---|
| `isApproved` | Catering-manager approval **only** (always `true` for customers/admins) | Admin: `PATCH /users/:id/approve` / `/reject` |
| `isActive` | Account suspension switch | Admin: `PATCH /users/:id/suspend` / `/activate` |

Suspended accounts are blocked **at login** and **rejected by `authenticate`** on every
protected route (including already-issued tokens). Admins cannot suspend themselves,
so the last admin can never lock the system out.

### Logout — known limitation (stateless)

`POST /api/auth/logout` returns 200, but JWTs are **stateless**: the server keeps no
session record, so an issued token stays valid until its 7-day expiry. Logout only
means "the frontend deletes its stored token."

> **Future improvement:** token revocation (denylist / refresh tokens) if you need
> instant server-side logout. Not implemented — documented as a deliberate trade-off.

---

## 4. Running locally

```powershell
npm install
npm run dev          # nodemon + tsx on http://localhost:8000
npm run type-check   # tsc --noEmit
npm run build        # tsc -> dist/
npm start            # node dist/server.js (production-style local run)
```

On startup the server connects to MongoDB and idempotently creates all indexes
(including the unique `users.email` index).

---

## 5. Deploying to Vercel

> **Status: not yet deployed.** The project is Vercel-*compatible* and verified by
> type-check/build + local smoke tests; an actual deploy has not been performed from
> this environment (no Vercel credentials). Treat the first real deploy as the final
> verification step.

### Files involved

| File | Role |
|---|---|
| `api/index.ts` | Serverless entry — 2 lines, exports the Express `app`, **no `app.listen`** |
| `vercel.json` | Rewrites `/(.*)` → `/api/index` so all routes hit the single function |
| `src/app.ts` | The Express app (CORS single exact origin from `env.CLIENT_URL`) |
| `src/server.ts` | Local dev only — calls `app.listen`, creates indexes |

`api/index.ts` sits outside tsconfig `rootDir: ./src`, so `npm run build` compiles
only `src/` — Vercel transpiles `api/` separately.

### Steps

1. **Import the repo** into Vercel (Framework Preset: *Other*; Build Command `npm run build`; no output dir needed).
2. **Set environment variables** in Vercel → Settings → Environment Variables:
   `NODE_ENV=production`, `MONGODB_URI`, `DB_NAME`, `JWT_SECRET`, `CLIENT_URL`
   (the *exact* production frontend origin, e.g. `https://your-app.vercel.app`),
   plus optional `SSLCOMMERZ_*` / `STRIPE_SECRET_KEY`.
   Do **not** set `SEED_ADMIN_*` on Vercel — run the seed locally against Atlas instead.
3. **Deploy.** If `validateEnv()` reports missing variables, the function fails fast
   with a clear message — fix the listed names and redeploy.
4. **Smoke-test the deployed URL**: `GET /api/categories` → 200,
   `POST /api/auth/register` → 201.

### Serverless notes

- **MongoDB:** `src/config/mongodb.ts` caches a module-level connection promise, so
  warm invocations reuse the connection (no per-request reconnect storm). Still use
  an Atlas connection pool sized for serverless (e.g. M0+ with a reasonable
  `maxPoolSize`).
- **No in-memory sessions** — auth is stateless JWT, safe across function instances.
- **CORS** allows exactly one origin (`CLIENT_URL`); set it to the real frontend URL,
  never `*`.
- **Index creation** runs in `server.ts` (local) and the seed script — **not** on each
  serverless invocation. Create indexes once via `npm run seed:admin` or a local start.
- If rewrites behave unexpectedly on the first deploy, the fallback config is the
  legacy `builds`/`routes` form — adjust `vercel.json` only after observing a real
  failure; do not change it speculatively.

---

## 6. Frontend integration status (important)

The Next.js frontend (`caterpro-client`) currently uses **Better Auth** with httpOnly
cookies and a **direct MongoDB connection** — it does **not** call this backend yet
(zero `fetch`/`axios` calls to the API exist in the frontend).

What already matches, so the future swap is clean:

- Role enum: `customer | cateringManager | admin` ✅
- Password rule: minimum 8 characters ✅
- User fields: `id, name, email, createdAt, role` ✅

### Planned swap (when frontend pages start consuming this API)

1. Replace `authClient.signIn/signUp/signOut/useSession` calls with `fetch` to
   `POST /api/auth/login`, `/register`, `/logout`, `GET /api/auth/me`.
2. Store the returned `token` (localStorage or an in-memory store) and send
   `Authorization: Bearer <token>` on every request.
3. Map responses: this API uses `{ success, message, data }` — not Better Auth's
   `{ data, error }` envelope.
4. **User migration:** Better Auth stores users in the `user`/`account`/`session`
   collections; this backend uses `users` (plural). Existing Better Auth accounts will
   **not** exist in `users` — either re-register, or write a one-time migration script
   copying `user` → `users` with a bcrypt-compatible password hash
   (Better Auth uses bcrypt by default, so hashes can be carried over as-is).
5. Remove Better Auth (`lib/auth.ts`, `app/api/auth/[...all]`) only after the swap is
   complete — and drop its `session`/`account`/`verification` collections.

---

## 7. API summary

### Auth
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | public | Always customer; auto-login → `{ user, token }` |
| POST | `/api/auth/login` | public | Identical 401 for unknown email / wrong password |
| GET | `/api/auth/me` | logged in | Current profile (no password hash) |
| POST | `/api/auth/logout` | logged in | Stateless — client deletes token (see §3) |

### Users (all admin-only)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/users` | List all users (public fields only) |
| POST | `/api/users` | Create `customer` or `cateringManager` — never `admin` |
| PATCH | `/api/users/:id/approve` | Catering-manager approval |
| PATCH | `/api/users/:id/reject` | Withdraw approval |
| PATCH | `/api/users/:id/suspend` | `isActive=false` (not self) |
| PATCH | `/api/users/:id/activate` | `isActive=true` |
| PATCH | `/api/users/:id/role` | Change role (not self) — protected path to create admins |

### Existing modules
`/api/categories`, `/api/packages`, `/api/bookings`, `/api/payments`, `/api/reviews`
— unchanged from previous phases.

---

## 8. Security checklist

- [x] Passwords hashed with bcrypt (10 rounds), never returned by any endpoint
- [x] JWT secret only from environment; missing secret → 500, never logged
- [x] Public registration cannot set `admin`/`cateringManager`
- [x] No public admin registration; first admin via one-time seed only
- [x] Duplicate emails → 409 (pre-check + unique index race catch)
- [x] Identical login error for unknown email vs wrong password
- [x] Suspended users blocked at login **and** by middleware (existing tokens die instantly)
- [x] CORS single exact origin (no wildcard)
- [x] `.env` gitignored; `.env.example` has placeholders only
- [ ] Token revocation / refresh tokens — **future improvement** (see §3)
