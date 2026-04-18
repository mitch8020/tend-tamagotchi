# Tend Tamagotchi — Project Context

> This file is the primary context reference for Claude Code agents working
> on this project. It is maintained by the PRD agent and updated by the
> orchestrator after each implementation pass.

## Project Overview

Tend Tamagotchi is a mobile-first web app that recreates the core Tamagotchi care loop: adopt a virtual pet, watch its stats decay in real time, and perform quick care actions (feed, play, clean, rest) to keep it happy. The MVP optimizes for frictionless first-touch — anonymous device-ID "auth", a single pet per device, two screens total.

## Tech Stack

| Layer      | Technology                                                                               |
| ---------- | ---------------------------------------------------------------------------------------- |
| Frontend   | Vite, React 19, TypeScript, TanStack Start/Router/Query, Tailwind CSS 4                  |
| Backend    | NestJS 11, TypeScript, Mongoose, class-validator                                         |
| Database   | MongoDB                                                                                  |
| Auth       | Anonymous device UUID via `X-Device-Id` header (localStorage-persisted client-side)      |
| Monitoring | Not decided — Sentry proposed (see PRD §12)                                              |

## Repository Layout

- `tend-tamagotchi-backend/` — NestJS 11 API server
- `tend-tamagotchi-frontend/` — Vite + TanStack Start web client
- `.claude/` — Agent workflows, PRD, context files, tickets

## Architecture Patterns

### Backend

- **Module triad**: controller → service → schema per NestJS module. DTOs for every request/response.
- **Authentication**: global `DeviceIdGuard` reads `X-Device-Id`, resolves `Player`, attaches to `request.player`. Missing/invalid header → `401`.
- **Lazy decay**: `PetStatsService.computeCurrentStats(pet, now)` is a pure function applied on every pet read. **No cron, no background jobs** — stats are always computed from `lastUpdatedAt` timestamps.
- **Validation**: `class-validator` DTOs + global `ValidationPipe`. `whitelist: true` strips unknown fields; `forbidNonWhitelisted: true` rejects them.
- **Error shape**: uniform via global `HttpExceptionFilter` — `{ statusCode, error, message, path, timestamp }`.

### Frontend

- **Server state**: TanStack Query is the single source of truth for pet and player data. Query keys: `['player']`, `['pet']`.
- **Client state**: local component state only. No Zustand, no Redux, no Context for global state in MVP.
- **Routing**: TanStack Router file-based routes under `src/routes/`. Two routes total: `/` (home) and `/adopt`.
- **Styling**: Tailwind CSS 4 utility-first with a `@theme` block in `src/styles.css` for the palette design tokens. Custom components for `StatBar`, `GlassButton`, `PetCanvas`, `MoodBubble`.
- **Aesthetic**: soft claymation / 3D cute. **Caveat Brush** (display) + **Nunito** (body) via Google Fonts. See `tend-tamagotchi-frontend/CLAUDE.md` and `tend-tamagotchi-frontend/design-mockup/index.html` for the canonical visual target.

## Data Model Summary

- **Player**: `{ _id (device UUID), createdAt, lastSeenAt }`. Has one Pet.
- **Pet**: `{ _id, playerId (unique), name, species, adoptedAt, stats }`. Belongs to Player. `stats` is embedded: each of `hunger | happiness | energy | cleanliness` is `{ value, lastUpdatedAt }`.

Stat convention: **higher = better** for all four. Decay drives toward 0; care actions push toward 100.

## Module Inventory

### Backend Modules

| Module        | Purpose                                          | Key Files                                                         |
| ------------- | ------------------------------------------------ | ----------------------------------------------------------------- |
| PlayerModule  | Device-ID bootstrap, player lifecycle            | `src/player/player.controller.ts`, `player.service.ts`            |
| PetModule     | Adoption, pet reads, care actions, stat decay    | `src/pet/pet.controller.ts`, `pet.service.ts`, `pet-stats.service.ts` |

### Frontend Feature Areas

| Area     | Purpose                                  | Key Files                                                |
| -------- | ---------------------------------------- | -------------------------------------------------------- |
| adopt    | Name + species selection, adopt flow     | `src/routes/adopt.tsx`, `src/components/adopt/`          |
| pet      | Home screen: pet canvas, stats, actions  | `src/routes/index.tsx`, `src/components/pet/`            |

## API Overview

- Base URL: `/api`. No `/v1` in MVP.
- Auth header: `X-Device-Id: <uuid>` on every endpoint except health.
- Error format: uniform `{ statusCode, error, message, path, timestamp }`.
- Endpoints (4 total):
  - `POST /api/players/bootstrap` — idempotent player create-or-get
  - `POST /api/pet` — adopt (409 if pet exists)
  - `GET /api/pet` — fetch pet with current decayed stats and derived mood
  - `POST /api/pet/actions/:action` — `:action` ∈ `feed|play|clean|rest`
- Rate limit: same action ≤ 1/sec per pet (server-enforced); global per-IP throttling via `@nestjs/throttler`.

## Environment & Config

**Backend** (`tend-tamagotchi-backend/.env`):

| Variable       | Purpose                                | Required |
| -------------- | -------------------------------------- | -------- |
| `MONGODB_URI`  | Mongo connection string                | Y        |
| `PORT`         | HTTP port (default 3001)               | N        |
| `CORS_ORIGIN`  | Comma-separated allowed frontend origins | Y        |
| `SENTRY_DSN`   | Error tracking DSN (once vendor decided) | N (Phase 2) |

**Frontend** (`tend-tamagotchi-frontend/.env`):

| Variable        | Purpose                      | Required |
| --------------- | ---------------------------- | -------- |
| `VITE_API_URL`  | Backend base URL (e.g. `http://localhost:3001`) | Y        |

## Current Implementation Status

> Updated by the orchestrator after each implementation pass.

| Module / Feature             | Status      | Last Updated |
| ---------------------------- | ----------- | ------------ |
| Backend: PlayerModule        | Not Started | 2026-04-17   |
| Backend: PetModule           | Not Started | 2026-04-17   |
| Backend: PetStatsService     | Not Started | 2026-04-17   |
| Frontend: device-ID boot     | Not Started | 2026-04-17   |
| Frontend: /adopt             | Not Started | 2026-04-17   |
| Frontend: / home screen      | Not Started | 2026-04-17   |
| Frontend: care action wiring | Not Started | 2026-04-17   |

## Conventions

- Commit format: `type(scope): description [ISSUE_ID]` — e.g., `feat(pet): add stat decay service [TEND-12]`
- Branch naming: `feature/ISSUE_ID-brief-description`
- PR requirements: lint + tests pass; PRD reference if adding a new feature
- Testing: backend unit tests on services (especially `PetStatsService`); frontend Vitest on hooks and pure logic. E2E deferred.

## Agent Workflow Reference

- **Bug fixes**: `.claude/bug-fix/BUG_FIX.md`
- **Feature planning**: `.claude/orchestrator/CREATE_PROMPT_PLAN.md`
- **Task execution**: `.claude/orchestrator/UNIVERSAL_ORCHESTRATOR.md`
- **PRD updates**: `.claude/prd/CREATE_PRD.md`
- **Tickets**: `.claude/tickets/` (analysis, fix plans, prompt plans)
- **Frontend aesthetic reference**: `tend-tamagotchi-frontend/design-mockup/index.html` (canonical visual target for home screen)
