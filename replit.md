# CareTrack — Care Management System

## Overview

A full-stack care home management web app (CareTrack) built on a pnpm monorepo. Features an admin panel and worker portal for managing client care schedules based on an ESP8266 alarm system.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Frontend**: React + Vite (artifacts/care-monitor)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **UI**: Tailwind CSS, shadcn/ui components, Lucide icons

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Application Features

### Admin Role
- Dashboard with summary stats, today's schedule overview, recent care logs
- Worker management (CRUD) — add/edit/delete workers, toggle active status
- Client management (CRUD) — full profile, schedule config, log history
- All logs view with date and worker filters

### Worker Role
- Worker dashboard — assigned clients, upcoming tasks
- Client care view — today's schedule per client, log activities with status and notes

### Schedule System (from ESP8266 code)
- **A2PI**: Every 2 hours (buzz 3s)
- **MAR Medication**:
  - Option 1: 8:00 AM only
  - Option 2: 8:00 AM & 8:00 PM
  - Option 3: 7:00 AM, 3:00 PM, 11:00 PM
- **ADL Reminders**: 6:30, 7:30, 8:00, 9:00, 12:00, 14:00, 14:30, 17:00, 18:00, 19:00, 21:00

## DB Schema

- `workers` — name, email, phone, gender, role, is_active, is_online, shift_started_at
- `clients` — name, ic_number, dob, gender, diagnosis, room_number, assigned_worker_id, medication_option, notes
- `care_logs` — client_id, worker_id, activity_type, activity_label, status, notes, logged_at
- `custom_tasks`, `reports`, `announcements`, `device_control` — additional tables for tasks, reports/complaints, announcements, ESP8266 device control

## Auth

Username + password authentication backed by bcrypt. Session stored in `localStorage` under key `caretrack_auth` with shape `{ role, workerId, workerName, username }`. Supervisors get effective admin role.

**Endpoints** (in `artifacts/api-server/src/routes/auth.ts`):
- `POST /api/auth/login` — body `{ username, password }`, returns `{ role, workerId, workerName, username }`
- `POST /api/auth/change-password` — body `{ username, currentPassword, newPassword }`. Identity is derived from `username` + `currentPassword` (same proof as a login), so callers cannot change another user's password without that user's current password.

**Schema:**
- `workers` table has `username` (unique) and `password_hash` columns
- New `admin_credentials` table holds the admin login (single row, username=`"admin"`)
- `shapeWorker()` strips `passwordHash` from all worker API responses

**Defaults:** Every existing worker + admin starts with password `"1111"`. Username for workers = lowercased local-part of email (e.g. `eidzal@gmail.com` → `eidzal`). The `ensureSeeded()` helper (run once per cold start) backfills any missing password hashes with bcrypt("1111").

**New worker creation:** `POST /api/workers` automatically derives a unique username from the email local-part (collision → numeric suffix) and sets `password_hash = bcrypt("1111")`. New workers can log in immediately with username + `1111`.

**Change password page:** `/tukar-katalaluan` (linked in sidebar). After successful change, clears auth and redirects to `/login`.

**Forgot password (phone-based recovery):** `/lupa-katalaluan` page reachable from a "Lupa kata laluan?" link beside the password field on `/login`.

- User enters their **username + registered phone number**. Backend `POST /api/auth/forgot-password` looks up the worker by username, normalises both phone numbers (digits only, drops leading `0` and `60` country code), and if they match, resets the worker's password to the system default `1111` (same as new-worker default).
- On success, the page shows the worker's username + the temporary password (`1111`) and tells them to log in with it and change via `/tukar-katalaluan`.
- On any failure (wrong username, wrong phone, no phone on file, inactive worker) the endpoint returns a **single generic error** to avoid leaking which field was wrong.
- Admin (`admin_credentials`) AND any worker with `role !== "worker"` (e.g. `supervisor`, which is admin-equivalent at login) are intentionally NOT eligible for this flow — they must contact a system administrator for a manual reset. The endpoint returns the same generic 404 for these accounts so it doesn't leak which usernames are privileged.
- Brute-force protection: in-memory rate limit per IP and per username, capped at **5 attempts per 15 minutes** (resets on server restart). Limit applies to all attempts regardless of outcome. Returns 429 with a Malay message when exceeded.
- Threat model note: this trusts that knowing username + phone is sufficient proof of identity for non-privileged worker accounts, which is reasonable for a small care-home setting where staff phones are private. Not suitable for public-internet apps without SMS OTP.

**Device control & admin-tunable settings:**

The ESP8266 alarm device polls `GET /api/device/sync` (combined endpoint) every `pollIntervalMs` to fetch both the current control state and its own configuration. Admin can tune the device entirely from the dashboard without re-flashing firmware.

- **Schema:** `device_settings` table (single row, id=1) — `deviceName`, `enabled`, `buzzerPin`, `buttonPin`, `buzzerFrequencyHz`, `beepOnMs`, `beepOffMs`, `pollIntervalMs`, `alertPattern` (`continuous` | `double` | `sos`), plus `lastSeenAt` updated on every firmware sync.
- **Endpoints:**
  - `GET /api/device/settings` — public read (firmware needs it).
  - `PUT /api/device/settings` — admin only (requires `x-admin-username` header). Server-side whitelisting + range validation in `updateDeviceSettings()` (`artifacts/api-server/src/lib/deviceState.ts`); invalid values are silently dropped.
  - `GET /api/device/sync` — combined `{control, settings}` for firmware. Side-effect: marks `lastSeenAt = now()`.
- **Admin page:** `/admin/peranti` (sidebar: "Peranti Penggera"). Shows online status (online if `lastSeenAt` < 30s ago), test/stop buttons, and form for all settings. Polls settings every 10s.
- **Firmware:** `attached_assets/caretrack_esp8266_admin_controlled.ino` — only WiFi creds + `SERVER_URL` are hardcoded; everything else is fetched at every poll. Supports HTTPS (insecure mode for dev/LAN). Old firmware variants in `attached_assets/` are kept for reference but `caretrack_esp8266_admin_controlled.ino` is the canonical one.

**Google login (hybrid via Clerk):** Real Google OAuth wired through Clerk. Coexists with username/password — does not replace it.

- `POST /api/auth/clerk-bridge` — accepts an authenticated Clerk session (via `clerkMiddleware`), then matches the Clerk user to a worker:
  1. By `workers.clerk_user_id` (already linked from previous sign-in), or
  2. By any of the Clerk user's email addresses against `workers.email` (auto-links on first sign-in by setting `clerk_user_id`).
  Returns the same `{ role, workerId, workerName, username }` shape as `/api/auth/login`. Inactive workers are rejected.
- **Admin login is intentionally NOT wired to Google.** Admin must use username + password. This avoids privilege escalation via Google accounts whose email might match an admin pattern.
- New columns: `workers.clerk_user_id` (text, unique, nullable). Allows existing workers to log in with Google as long as their Google email matches their stored email.
- New routes in care-monitor: `/sign-in` (Clerk's hosted-style `<SignIn>` component, themed to match CareTrack) and `/clerk-bridge` (post-OAuth landing page that calls the bridge endpoint, sets `caretrack_auth` localStorage, then redirects to `/` or `/worker`).
- The "Log masuk dengan Google" button on `/login` now navigates to `/sign-in`.
- `setupClerkWhitelabelAuth()` provisioned `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` automatically.

## Aggregate Report (Laporan Himpunan)

Admin-only printable report combining derived data from all major tables.

- Frontend: `/admin/laporan-himpunan` (linked in admin sidebar, icon FileBarChart). Date range filter with presets (Today / 7 days / 30 days / 90 days). Print button uses `window.print()`.
- Backend: `GET /api/reports/aggregate?from=YYYY-MM-DD&to=YYYY-MM-DD` returns one combined JSON payload with: client/worker counts (by gender, role, medication option, online-now), care-log totals (by status / activity type / per worker / per client / per day), and reports/complaints stats. Direct fetch (no codegen — see codegen tech debt).
- **Server-side authz:** the endpoint requires either header `x-admin-username: admin` (matched against `admin_credentials`) OR `x-worker-id: <id>` of an active worker whose role is `admin` or `supervisor`. Frontend sends both headers based on the localStorage auth shape. Workers (role `worker`) get 403; missing/invalid headers get 401. This matches the rest of the app's client-supplied identity model — true session-based auth is a future hardening step.
- Print CSS in `index.css` (`@media print`) hides sidebar/header so only the report content prints. Print-only header includes title, date range, and generation timestamp.

## Institutions & Self-Registration

Admin can manage care institutions and share registration links so new workers can sign themselves up under a specific institution.

- **DB:** new `institutions` table (`id`, `name`, `code` unique, `created_at`). New nullable column `workers.institution_id` (FK with `ON DELETE SET NULL`).
- **Admin page** `/admin/institusi` (sidebar item "Institusi", icon Building2):
  - Create form (name only — code is auto-slugified, e.g. "Rumah Seri Kenangan Cheras" → `rumah-seri-kenangan-cheras`).
  - List of institutions with worker counts and a copyable shareable URL `https://<host>/daftar/<code>`.
  - Delete button (workers under it have `institution_id` set to NULL — they're not deleted).
- **Public registration**:
  - `/daftar` lists all institutions; user picks one.
  - `/daftar/:code` is the actual sign-up form (name, email, optional phone, optional gender, password). On success, the new worker is auto-logged-in and redirected to `/worker`.
- **Login page** has a new "Pekerja baru? Daftar di sini" link that goes to `/daftar`.
- **Backend endpoints**:
  - `GET /api/institutions` — public list (id/name/code only).
  - `GET /api/institutions/by-code/:code` — public lookup (used by registration page to confirm the institution name).
  - `POST /api/institutions` — admin only (header gate).
  - `DELETE /api/institutions/:id` — admin only.
  - `GET /api/institutions/:id/stats` — admin only, returns worker count.
  - `POST /api/auth/register` — public. Body: `institutionCode`, `name`, `email`, `password`, optional `phone`/`gender`. Validates email format and password length (≥4), rejects duplicate emails (409), derives unique username from email local-part, sets `role=worker`. Returns the same auth shape as `/api/auth/login` plus `institutionName`.

## Profile Page

`/profil` — user-facing profile page (artifacts/care-monitor/src/pages/profile.tsx). Shows logged-in user's worker info (name, email, phone, gender, role, online status) read-only. Linked from sidebar in both adminNav and workerNav. Admin sessions without a workerId show an "Akaun Pentadbir" placeholder.

## Codegen — IMPORTANT TECH DEBT

The OpenAPI spec at `lib/api-spec/openapi.yaml` only defines a subset of the API surface (workers, clients, announcements, device control). The endpoints for `schedules`, `careLogs`, `customTasks`, `reports`, `dashboard`, `worker-clients`, `today-schedule` are implemented in `artifacts/api-server/src/routes/*` but not in the OpenAPI spec — their zod schemas (in `lib/api-zod/src/generated/api.ts`) and react-query hooks (in `lib/api-client-react/src/generated/api.{ts,schemas.ts}`) were hand-edited into the "generated" files.

**Do NOT run `pnpm --filter @workspace/api-spec run codegen` without first backing up these files.** Orval's `clean: true` will wipe the hand-maintained schemas and break the build. If schemas need updating:
1. Patch the generated files manually (matching existing style), OR
2. First add the missing endpoint definitions to `openapi.yaml`, then regenerate.

After codegen, `lib/api-zod/src/index.ts` must contain only `export * from "./generated/api";` (orval's zod target does not produce `api.schemas.ts`).

## Mobile App (artifacts/mobile) — CareTrack Mobile

Expo SDK 54 mobile app (Malay UI) at `/mobile/` with both worker + admin roles in a single binary.

- **Tech:** Expo Router, AsyncStorage session, direct `fetch` (NO codegen — would wipe hand-maintained schemas).
- **Auth:** AuthContext wraps Stack; `lib/auth.ts` persists session under key `caretrack.session.v1`. Session shape `{role, workerId, workerName, username}`. Admin login `admin/1111`; workers use email-local-part + their password.
- **Routing structure:**
  - `app/(worker)/` — tab group for workers (index, announcements, report, profile)
  - `app/(admin)/` — tab group for admins (index, workers, clients, more)
  - `app/manage/` — Stack screens reachable from admin "Lagi" menu (announcements, reports, peranti). Folder is named `manage/` not `admin/` to avoid expo-router conflict with the `(admin)` group.
  - `app/client/[id].tsx` — client detail
- **API:** `lib/api.ts` `api(path, {method, body, adminUsername})`. Base URL = `https://${EXPO_PUBLIC_DOMAIN}`. Sets `x-admin-username` header when `adminUsername` provided. Mobile MUST pass `session?.username` as `adminUsername` for admin-only calls (`/announcements` POST, `/device/settings` PUT, etc.).
- **Push notifications:** `lib/push.ts` uses `expo-notifications` + `expo-device`. Gates on `Platform.OS!=='web' && Device.isDevice`. Acquires Expo push token, sends to `POST /api/push/register` with server-verified role/workerId. Unregisters on logout. Failures are silent (try/catch).
- **Artifact config:** `artifact.toml` had `ensurePreviewReachable = "/status"` removed because Metro cold-bundle exceeds the workflow's preview health-check window and was repeatedly killing the process. Workflow is now configured without the readiness probe; Metro takes ~25-40s to bundle on first start.
- **Feature parity (May 2026):** Mobile now mirrors web for both roles.
  - Worker dashboard (`(worker)/index.tsx`): shift toggle, today-tasks list with mark-done, **announcements**, **Klien Saya** quick-list, **active task alert polling** (recursive setTimeout, gated on `isOnline`) with dismiss, **Laporan & Aduan Saya** CRUD modal (type=report/complaint, optional clientId, edit/delete only when status=open).
  - Worker report (`(worker)/report.tsx`): rewritten — type values now `report`/`complaint` (matches web; was `incident/concern/feedback/other`), optional client picker, list of own reports with edit/delete and admin response display.
  - Admin reports (`manage/reports.tsx`): status (open/resolved/all) + type (report/complaint/all) filters, summary cards, **Balas modal** (PATCH `adminResponse` + `status=resolved`), toggle resolved/open button.
  - Admin clients (`(admin)/clients.tsx`): FAB + Tambah/Edit modal (all CreateClientBody fields incl. `medicationOption` chips, autoAssign toggle for create-only), per-row Auto/Edit/Padam actions.
  - Admin workers (`(admin)/workers.tsx`): FAB + Tambah modal (CreateWorkerBody — name/email/phone/gender/role; default password "1111"), inline Nyahaktif/Aktifkan toggle.
  - Client detail (`client/[id].tsx`): 4 tabs — Info / Jadual / Tugasan / Log. Admin-only schedule editor (PUT `/clients/:id/schedule` with `medicationOption`) and custom-tasks CRUD (POST `/clients/:id/custom-tasks`, PATCH/DELETE `/custom-tasks/:taskId`); workers see read-only.
  - Custom-task `scheduledTime` is the time-of-day string `"HH:MM"` (matches web `client-detail.tsx`); not ISO.
  - Not yet ported (lower priority): admin dashboard (`(admin)/index.tsx`) clickable stat popups, device control bar, schedule/missed/completed lists from `artifacts/care-monitor/src/pages/admin/dashboard.tsx`.

## Push Notifications (server side)

- **Schema:** `push_tokens` table (`lib/db/src/schema/pushTokens.ts`) — `id`, `worker_id` (nullable, fk implied), `username`, `role`, `token` (unique), `platform`, `created_at`, `updated_at`. Created via raw SQL migration (no Drizzle migration file).
- **Helpers:** `artifacts/api-server/src/lib/expoPush.ts` — `sendPushToAudience(audience, message)` and `sendPushToWorker(workerId, message)`. POSTs to `https://exp.host/--/api/v2/push/send`. Removes tokens that return `DeviceNotRegistered`.
- **Endpoints (`routes/push.ts`):**
  - `POST /api/push/register` — body `{token, role, workerId?, platform?}`. **Server-verified identity:** if `role==="admin"`, requires valid `x-admin-username` header (matched against `admin_credentials`). Otherwise validates `workerId` against an active `workers` row and uses that worker's role/username. Client cannot spoof `username` or `role`.
  - `POST /api/push/unregister` — body `{token}`. Deletes the token row.
- **Wiring:**
  - `POST /api/announcements` (in `routes/announcements.ts`) — admin-gated via shared `requireAdmin`; on success, fires push to the announcement's audience with title `"Pengumuman: <title>"`.
  - `POST /api/device/control/ring` (in `app.ts`) — public (firmware/worker can call); fires push to admins with title `"Loceng penjaga ditekan"`.
  - `POST /api/device/control/ack` and `/reset` are admin-gated.
- **Shared admin auth:** `artifacts/api-server/src/lib/adminAuth.ts` exports `requireAdmin(req,res)` (same logic as `institutions.ts` — header `x-admin-username` matched against `admin_credentials`, OR `x-worker-id` matched against active worker with role `admin|supervisor`).

## Worker Dashboard — Pending Tasks Count

`GET /api/workers/:id/today-tasks` — server-side endpoint (in `workers.ts`) that returns today's **pending** schedule entries for the worker's visible clients. Applies the same shift+role+gender visibility rules as `/workers/:id/clients`. The dashboard (`artifacts/care-monitor/src/pages/worker/dashboard.tsx`) uses this directly via `useQuery` (no client-side filtering needed). Invalidated on shift toggle.
