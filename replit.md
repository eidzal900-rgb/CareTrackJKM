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

- `workers` — name, email, phone, role, is_active
- `clients` — name, ic_number, dob, gender, diagnosis, room_number, assigned_worker_id, medication_option, notes
- `care_logs` — client_id, worker_id, activity_type, activity_label, status, notes, logged_at

## Auth

Simple role-based access (no real authentication). Role stored in localStorage. Admin and Worker roles.

## Codegen Note

After codegen, manually update `lib/api-zod/src/index.ts` to only export from `./generated/api` (not `./generated/types`) to avoid duplicate export conflicts.
