# Tend Tamagotchi — Product Requirements Document

**Version**: 1.0
**Created**: 2026-04-17
**Status**: Approved
**Tech Stack**: Vite + React 19 + TypeScript + TanStack Start/Router + Tailwind CSS 4 (frontend); NestJS 11 + TypeScript + Mongoose (backend); MongoDB (database); anonymous device-ID auth

---

## 1. Product Overview

### 1.1 Purpose

Tend Tamagotchi is a mobile-first web app that recreates the core Tamagotchi loop as a lightweight, playful virtual-pet experience. A player adopts a pet, checks on it throughout the day, and performs quick care actions (feed, play, clean, rest) to keep its stats healthy. Stats decay in real time, so returning to the pet is rewarded with a visibly happier creature. The app exists to deliver a tiny, delightful ritual that fits into the spare moments of a phone-first day.

### 1.2 Target Users

**Primary user (single role)**: An individual casual player on a mobile browser. They want a low-commitment companion they can check on between tasks. They do not need accounts, social features, or progression systems to enjoy the core loop.

MVP assumes a single implicit role ("player"). No admin, no moderator, no shared-space roles.

### 1.3 Success Criteria

- A new user can adopt a pet and perform their first care action within **60 seconds** of landing on the home screen.
- The home screen loads on a mid-tier Android phone on 4G with **LCP < 2.5s**.
- At a glance, a user can tell which stat(s) need attention **without reading any text** — mood render and stat-bar color do the work.
- A returning user who has not opened the app in 4+ hours sees visibly lower stats and a mood change, confirming real-time decay is working.
- Zero crashes/broken states across the core loop (bootstrap → adopt → care) in manual QA across iOS Safari and Android Chrome.

---

## 2. System Architecture

### 2.1 Tech Stack

| Layer      | Technology                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------- |
| Frontend   | Vite, React 19, TypeScript, TanStack Start, TanStack Router, TanStack Query, Tailwind CSS 4  |
| Backend    | NestJS 11, TypeScript, Mongoose, class-validator, class-transformer                          |
| Database   | MongoDB                                                                                      |
| Auth       | Anonymous device UUID sent via `X-Device-Id` header, generated client-side and persisted in `localStorage` |
| Storage    | None (no file uploads for MVP)                                                               |
| Deployment | TBD — see Open Questions §12                                                                 |
| Monitoring | Sentry (proposed default, unconfirmed — see Open Questions §12)                              |

### 2.2 Repository Structure

```
Tend Tamagotchi/
├── .claude/
│   ├── bug-fix/
│   ├── orchestrator/
│   ├── prd/
│   ├── tickets/
│   ├── skills/
│   ├── CLAUDE.md
│   └── PRD.md
├── tend-tamagotchi-backend/
│   ├── src/
│   │   ├── player/
│   │   │   ├── player.controller.ts
│   │   │   ├── player.service.ts
│   │   │   ├── player.module.ts
│   │   │   ├── schemas/
│   │   │   └── dto/
│   │   ├── pet/
│   │   │   ├── pet.controller.ts
│   │   │   ├── pet.service.ts
│   │   │   ├── pet-stats.service.ts
│   │   │   ├── pet.module.ts
│   │   │   ├── schemas/
│   │   │   └── dto/
│   │   ├── common/
│   │   │   ├── guards/
│   │   │   │   └── device-id.guard.ts
│   │   │   ├── decorators/
│   │   │   └── filters/
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── CLAUDE.md
│   └── README.md
└── tend-tamagotchi-frontend/
    ├── src/
    │   ├── api/
    │   ├── components/
    │   │   ├── common/
    │   │   ├── pet/
    │   │   └── adopt/
    │   ├── hooks/
    │   ├── routes/
    │   │   ├── index.tsx
    │   │   └── adopt.tsx
    │   ├── lib/
    │   ├── styles.css
    │   └── router.tsx
    ├── design-mockup/
    │   └── index.html
    ├── CLAUDE.md
    └── README.md
```

### 2.3 Multi-Tenancy & Data Isolation

Not applicable. Each device owns exactly one `Player` document and one `Pet` document. Data is isolated at the `playerId` level — every `Pet` query is scoped to the requesting device's player.

---

## 3. Authentication & Authorization

### 3.1 Authentication Flow

Tend Tamagotchi uses a **zero-friction anonymous authentication model**:

1. On first visit, the frontend generates a v4 UUID (`crypto.randomUUID()`) and stores it in `localStorage` under key `tend:deviceId`.
2. The frontend calls `POST /api/players/bootstrap` with header `X-Device-Id: <uuid>`. This endpoint is idempotent — it creates a new `Player` if one doesn't exist for this UUID, or returns the existing one.
3. Every subsequent API call includes `X-Device-Id: <uuid>`.
4. Backend resolves the header to a `Player` document on each request via `DeviceIdGuard`.

No password reset, no session expiry, no logout. If the user clears browser storage, the pet is unrecoverable in MVP. This trade-off is accepted — the MVP scope explicitly optimizes for frictionless first-touch over durability. Cross-device sync is slated for Phase 2 (see §10).

### 3.2 User Roles & Permissions

| Role   | Description                                                   | Key Permissions                                         |
| ------ | ------------------------------------------------------------- | ------------------------------------------------------- |
| player | The single end-user; implicitly every visitor with a deviceId | Read and write own `Player` and own `Pet` (scoped by deviceId) |

No other roles. No admin surface for MVP.

### 3.3 Authorization Rules

- All endpoints except the health check require a valid `X-Device-Id` header (enforced by a global `DeviceIdGuard`).
- Resource access is **implicitly scoped**: every query and mutation is filtered by `playerId` derived from the authenticated device. A player cannot address another player's pet because every endpoint operates on "the pet belonging to the requesting device" — there is no public pet ID surface.
- No RBAC, no ACLs. Missing or malformed `X-Device-Id` → `401 Unauthorized`. Valid device-ID but no corresponding `Player` → allowed only on `/api/players/bootstrap`, which creates it; all other endpoints return `404` in that case.

---

## 4. Data Model

### 4.1 Entity Relationship Overview

Two entities only. `Player` is the account root; `Pet` is owned 1:1 by a `Player` (enforced by unique index on `Pet.playerId`). Stats live embedded inside the `Pet` document as a sub-document — there is no separate `Stats` collection because stats are always fetched and updated with their pet and have no lifecycle of their own.

```
Player  ──1:1──▶  Pet
                   └── stats (embedded: hunger, happiness, energy, cleanliness)
```

### 4.2 Schemas

#### Player

| Field       | Type   | Required | Description                                           | Constraints                                   |
| ----------- | ------ | -------- | ----------------------------------------------------- | --------------------------------------------- |
| _id         | string | Y        | Device UUID (primary key, provided by client)         | v4 UUID format; length = 36                   |
| createdAt   | Date   | Y        | First bootstrap timestamp                             | Immutable after creation                      |
| lastSeenAt  | Date   | Y        | Updated on every authenticated request                | Set by `DeviceIdGuard`                        |

**Indexes**:
- `_id` (primary key) — lookup on every request.

**Relationships**:
- Has one `Pet` (via `Pet.playerId` foreign key, unique).

**Business Rules**:
- `_id` is client-generated, not server-generated. The frontend is the source of truth for device identity.
- `lastSeenAt` updates are fire-and-forget and must not block the response.

#### Pet

| Field       | Type                          | Required | Description                                                       | Constraints                                                  |
| ----------- | ----------------------------- | -------- | ----------------------------------------------------------------- | ------------------------------------------------------------ |
| _id         | ObjectId                      | Y        | Mongo-generated pet ID                                            | Auto                                                         |
| playerId    | string (ref Player._id)       | Y        | Owning player's device UUID                                       | Unique — one pet per player in MVP                           |
| name        | string                        | Y        | User-chosen pet name                                              | 1–20 chars, trimmed, no leading/trailing whitespace          |
| species     | string (enum)                 | Y        | Visual variant                                                    | One of: `blob`, `catblob`, `bunnyblob`                       |
| adoptedAt   | Date                          | Y        | Pet creation timestamp                                            | Immutable                                                    |
| stats       | object (embedded, see below)  | Y        | Current stat snapshot + last-updated timestamps                   | All four sub-fields required                                 |

**Embedded `stats` shape** (each stat is an object, not a scalar):

| Field         | Type   | Required | Description                                                      | Constraints       |
| ------------- | ------ | -------- | ---------------------------------------------------------------- | ----------------- |
| hunger        | object | Y        | `{ value: number, lastUpdatedAt: Date }`                         | value ∈ [0, 100]  |
| happiness     | object | Y        | `{ value: number, lastUpdatedAt: Date }`                         | value ∈ [0, 100]  |
| energy        | object | Y        | `{ value: number, lastUpdatedAt: Date }`                         | value ∈ [0, 100]  |
| cleanliness   | object | Y        | `{ value: number, lastUpdatedAt: Date }`                         | value ∈ [0, 100]  |

**Indexes**:
- `playerId` (unique) — ensures one pet per player and speeds owner lookup.

**Relationships**:
- Belongs to `Player` via `playerId`.

**Business Rules**:
- **Stat convention**: For hunger, **higher = more satisfied (i.e., less hungry)**. Same for cleanliness (higher = cleaner). This keeps all four stats semantically uniform: "higher is better". Stat decay drives values toward 0 (needy); care actions push values toward 100.
- **Lazy decay formula** (applied on every read):
  ```
  currentValue = clamp(0, 100, stats.<name>.value - decayRatePerHour[<name>] * hoursSince(stats.<name>.lastUpdatedAt))
  ```
- **Decay rates** (per hour, applied independently to each stat):
  | Stat        | Decay / hour |
  | ----------- | ------------ |
  | hunger      | 8            |
  | happiness   | 6            |
  | energy      | 5            |
  | cleanliness | 4            |
  These tune so a fully satisfied pet (all stats 100) drifts into "needs attention" territory (< 40) in roughly 8–10 hours of neglect — a typical sleep window.
- **Care action deltas** (applied on the matching stat, value bumped by this amount, then clamped to 100; `lastUpdatedAt` set to `now`):
  | Action | Primary effect       | Secondary effect       |
  | ------ | -------------------- | ---------------------- |
  | feed   | hunger +40           | —                      |
  | play   | happiness +35        | energy −15             |
  | clean  | cleanliness +50      | —                      |
  | rest   | energy +45           | hunger −10             |
- **Action rate limit**: The same action cannot be performed more than once per second per pet. Enforced server-side by checking `stats.<name>.lastUpdatedAt`.
- **Mood** is a derived (not stored) value computed from the four current stats — see §7.6.

---

## 5. API Design

### 5.1 API Conventions

- **Base URL**: `/api`
- **Versioning**: No `/v1` prefix in MVP; revisit if a breaking change ships.
- **Auth header**: `X-Device-Id: <uuid>` on every request except the health check.
- **Content type**: `application/json` for both request and response bodies.
- **Error format** (uniform via a global `HttpExceptionFilter`):
  ```json
  {
    "statusCode": 400,
    "error": "Bad Request",
    "message": "Pet name must be 1–20 characters",
    "path": "/api/pet",
    "timestamp": "2026-04-17T12:34:56.789Z"
  }
  ```
- **Pagination**: Not applicable to any MVP endpoint (no list surfaces).
- **Validation**: DTOs with `class-validator` decorators; request bodies that fail validation return `400` with a `message` array describing each violation.

### 5.2 Endpoints by Module

#### Player Module

| Method | Endpoint                  | Auth | Description                                                      | Request Body | Response                                                  |
| ------ | ------------------------- | ---- | ---------------------------------------------------------------- | ------------ | --------------------------------------------------------- |
| POST   | /api/players/bootstrap    | Y    | Idempotent — create or fetch the player for the header's deviceId | (empty)      | `{ id, createdAt, lastSeenAt, hasPet: boolean }`          |

#### Pet Module

| Method | Endpoint                     | Auth | Description                                                                     | Request Body                                | Response                                          |
| ------ | ---------------------------- | ---- | ------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------- |
| POST   | /api/pet                     | Y    | Adopt a pet for this player. Fails with `409` if player already has one.        | `{ name: string, species: "blob" \| "catblob" \| "bunnyblob" }` | `PetResponse` (see below)                         |
| GET    | /api/pet                     | Y    | Return the player's pet with lazy-computed current stats. Fails `404` if none.  | (none)                                      | `PetResponse`                                     |
| POST   | /api/pet/actions/:action     | Y    | Apply a care action. `:action` ∈ `feed \| play \| clean \| rest`.                 | (empty)                                     | `PetResponse` (post-action, with updated stats)   |

**`PetResponse` shape**:
```json
{
  "id": "...",
  "name": "Momo",
  "species": "catblob",
  "adoptedAt": "2026-04-01T09:00:00.000Z",
  "stats": {
    "hunger":      { "value": 73, "lastUpdatedAt": "2026-04-17T11:00:00.000Z" },
    "happiness":   { "value": 64, "lastUpdatedAt": "2026-04-17T10:30:00.000Z" },
    "energy":      { "value": 55, "lastUpdatedAt": "2026-04-17T11:12:00.000Z" },
    "cleanliness": { "value": 81, "lastUpdatedAt": "2026-04-17T09:45:00.000Z" }
  },
  "mood": "content"
}
```
Note: `stats[*].value` in the response is the **current computed value after decay**, not the stored value. The `lastUpdatedAt` field is passed through as-is so the client can cross-check.

---

## 6. Frontend Architecture

### 6.1 Navigation Structure

Linear, no sidebar, no top-nav. The app has two canonical screens and an implicit boot flow:

1. **Boot** (no UI, runs on every page load): read or mint deviceId → `POST /api/players/bootstrap` → decide next screen based on `hasPet`.
2. **Adopt screen** (`/adopt`): shown when `hasPet === false`. Name input + species picker + adopt button.
3. **Home screen** (`/`): shown when `hasPet === true`. Pet render, stat bars, four action buttons.

No back button, no history stack beyond browser default. Adopt → Home is a one-way transition.

### 6.2 Page Inventory

| Page    | Route    | Purpose                                                     | Key Components                                                                                             |
| ------- | -------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Home    | `/`      | Main care loop — see pet, stats, mood; perform actions      | `PetCanvas`, `StatBar` (×4), `GlassButton` (×4), `MoodBubble`, `SkyBackground`                             |
| Adopt   | `/adopt` | One-time pet creation — name + species                      | `AdoptForm` (name `TextField` + `SpeciesPicker`), `AdoptButton`, `SkyBackground`                           |

### 6.3 State Management

- **Server state**: TanStack Query is the single source of truth. Query key `['pet']` holds the pet; `['player']` holds the player. All care actions are `useMutation` calls that optimistically update `['pet']` and invalidate on settle.
- **Client state**: None beyond local component state. No Zustand, no Redux, no Context for global state in MVP.
- **Device ID**: Stored in `localStorage` under `tend:deviceId`. Read once at boot into an API-client module; injected into every fetch via a default request header.

### 6.4 Component Conventions

- Function components only. Props typed with `type`, not `interface`, for consistency with TanStack patterns.
- One component per file. File named PascalCase (`StatBar.tsx`); default export matches filename.
- Feature-scoped components live under `components/<feature>/` (e.g., `components/pet/PetCanvas.tsx`); truly shared primitives under `components/common/`.
- Tailwind CSS 4 utility-first. Use a `@theme` block in `styles.css` to centralize the aesthetic palette as design tokens.
- **Aesthetic direction** (encoded in detail in frontend CLAUDE.md and `design-mockup/index.html`): soft claymation / 3D cute. Pastel dusk gradient sky, 3D clay-shaded pet, glassy rounded buttons. **Display font: Caveat Brush. Body font: Nunito.** Both via Google Fonts. Do not substitute Inter, Roboto, or system-ui.

---

## 7. Features — Detailed Specifications

### 7.1 Player Bootstrap

**Priority**: P0 (MVP)
**Modules**: `PlayerModule` (backend); boot sequence in `router.tsx` / API client (frontend)

**User Story**: As a first-time visitor, I want the app to "just work" without creating an account, so that I can start caring for a pet within seconds of opening the link.

**Acceptance Criteria**:
1. Opening the app on a device with no `tend:deviceId` in `localStorage` generates a v4 UUID and writes it.
2. The boot sequence calls `POST /api/players/bootstrap` with the `X-Device-Id` header set.
3. If no `Player` document exists for this deviceId, one is created; otherwise the existing one is returned. Behavior is idempotent across retries.
4. The response includes `hasPet: boolean` so the router can redirect: `false` → `/adopt`, `true` → `/`.
5. On network failure, the app shows a retry UI; it does not advance past the boot screen with an unauthenticated state.

**Technical Notes**:
- UUID generation uses `crypto.randomUUID()` (available in all target browsers).
- `lastSeenAt` updates happen inside `DeviceIdGuard` as a non-blocking `findOneAndUpdate` (do not await before releasing the request).

**Edge Cases**:
- `localStorage` disabled (Safari private mode edge case) → show a friendly error explaining the app needs browser storage. Do not attempt to proceed.
- Stale deviceId pointing at a deleted-on-server player → re-create the player on bootstrap (idempotent).

---

### 7.2 Pet Adoption

**Priority**: P0 (MVP)
**Modules**: `PetModule` (backend); `adopt` route + `AdoptForm` component (frontend)

**User Story**: As a new player, I want to name my pet and choose what it looks like, so that it feels like mine from the first moment.

**Acceptance Criteria**:
1. The adopt screen shows a single-field name input and a horizontally-scrollable or grid species picker with three options: **blob**, **catblob**, **bunnyblob**, each rendered in the same claymation style.
2. Name input validates inline: empty → disabled button; > 20 chars → inline error "Keep it short — 20 characters or fewer."
3. Selecting a species visually highlights it with a soft glow; the name field's placeholder changes to the selected species's suggested name (e.g., "Momo" for catblob).
4. Tapping "Adopt" calls `POST /api/pet` with `{ name, species }`. On success, the client writes the pet into the `['pet']` query cache and navigates to `/`.
5. All four stats are initialized to **value: 80, lastUpdatedAt: now** on adoption (happy baseline, so first care action isn't required immediately).
6. Attempting to adopt when a pet already exists returns `409 Conflict` and the client navigates to `/` instead of showing an error (resilient to duplicate POSTs).

**Technical Notes**:
- Species enum validation lives in the DTO (`@IsIn(['blob', 'catblob', 'bunnyblob'])`).
- Name trimming happens server-side before persistence; client trims for UX preview.

**Edge Cases**:
- Submit double-tap → client disables the button during the mutation; server-side unique index on `playerId` is the backstop.
- Name contains only whitespace → validation error (after trim: empty).
- Emoji in name → allowed; counted as multi-byte characters toward the 20-char limit (UTF-8 string length, not grapheme count — documented as intentional simplification for MVP).

---

### 7.3 Pet Home Screen

**Priority**: P0 (MVP)
**Modules**: `PetModule.getPet` (backend); `index` route + `PetCanvas`, `StatBar`, `MoodBubble` (frontend)

**User Story**: As a player checking on my pet, I want to see its current condition at a glance, so that I immediately know what (if anything) it needs from me.

**Acceptance Criteria**:
1. Loading `/` calls `GET /api/pet`. Response includes lazy-computed current stat values and a derived `mood`.
2. The pet is rendered centered, large, with an idle breathing animation.
3. Four stat bars (Hunger, Happiness, Energy, Cleanliness) are visible without scrolling on a 390×844 viewport. Each bar's fill is proportional to the current value.
4. Any stat below 30 renders its bar in the alert accent color (`--accent`). Any stat at 0 adds a pulsing outline to draw the eye.
5. A mood bubble above the pet shows one of: `ecstatic`, `content`, `neutral`, `grumpy`, `miserable` (see §7.6 for derivation).
6. On page load, stat bars animate in with staggered `animation-delay` (0ms, 80ms, 160ms, 240ms) using a spring ease.
7. If the pet endpoint returns `404` (no pet despite `hasPet: true` from a stale cache), the client falls back to `/adopt`.

**Technical Notes**:
- Polling: TanStack Query refetches on `window.focus` and every 60s while the tab is visible. No WebSocket needed — lazy decay means fresh values come from any new fetch.
- The pet SVG is a React component, not a raster asset, so it scales and can be color-tinted per species without new assets.

**Edge Cases**:
- All stats at 0 → mood is `miserable`; pet slumps visually (static pose); action buttons still work.
- Network slow → skeleton state on stat bars; pet silhouette renders immediately (no layout shift).

---

### 7.4 Care Actions (Feed / Play / Clean / Rest)

**Priority**: P0 (MVP)
**Modules**: `PetModule.applyAction` + `PetStatsService` (backend); `GlassButton` + `useCareMutation` hook (frontend)

**User Story**: As a player, I want to perform quick care actions with a single tap, so that I can tend to my pet in the few seconds I have.

**Acceptance Criteria**:
1. Four glassy buttons are permanently visible at the bottom of the home screen: **🍎 Feed**, **🎾 Play**, **🧼 Clean**, **💤 Rest**. Each is a minimum 48×48 touch target.
2. Tapping a button triggers a subtle spring press animation (scale 0.94, shadow collapse) and sends `POST /api/pet/actions/:action`.
3. The response returns the updated pet; TanStack Query cache is updated. The relevant stat bar animates from its previous value to its new value with a bouncy spring easing.
4. On success, the pet plays a brief reaction animation (e.g., wiggle for feed, bounce for play, sparkle for clean, droopy-eyes for rest). Reaction lasts ≤ 800ms and does not block further input.
5. Stat deltas and side-effects match the table in §4.2. Example: `play` increases happiness by 35 and decreases energy by 15.
6. If the same action is attempted within 1 second of the previous (server-tracked), the server returns `429 Too Many Requests`; client swallows the error and shows a gentle "Give them a second!" toast.

**Technical Notes**:
- Optimistic update: frontend applies the expected delta to the cache immediately on mutation start, then overwrites with the server's authoritative response on settle. If the mutation errors, revert.
- All side effects are computed atomically server-side: read pet with decay applied → apply primary delta → apply secondary delta → clamp → save → return.

**Edge Cases**:
- Action applied when the affected stat is already at 100 → value stays at 100 (clamped), `lastUpdatedAt` still updates. The UI shows a subtle "already full" hint the first time it happens per session.
- Action applied when the secondary-effect stat is already at 0 → value stays at 0 (clamped). No user-facing penalty.
- Concurrent taps of different actions → both succeed; order determined by server receipt.

---

### 7.5 Lazy Stat Decay

**Priority**: P0 (MVP)
**Modules**: `PetStatsService.computeCurrentStats` (backend pure function)

**User Story**: As a player returning after hours away, I want to see that my pet's needs have changed while I was gone, so that my return feels meaningful.

**Acceptance Criteria**:
1. Every `GET /api/pet` response reflects current stat values decayed from their stored `value` using the `lastUpdatedAt` timestamp and the per-stat decay rate (§4.2).
2. Decay is computed as a pure function on read. **No background jobs, no cron, no scheduled tasks** are introduced for MVP.
3. Decay is monotonic: a subsequent read never returns a higher value than the prior read (unless a care action happened between them).
4. `lastUpdatedAt` only advances on: pet creation, care actions affecting that stat. Reads do not mutate stored values.
5. Time math uses wall-clock UTC. Client clock skew does not affect decay (server is authoritative).

**Technical Notes**:
- `computeCurrentStats(pet, now: Date): PetResponse['stats']` is a pure function exported from `PetStatsService` and covered by unit tests including: zero elapsed time, decay to 0 floor, mid-range decay, multi-day elapsed.
- The same function runs before any care action's delta is applied — so a stat at 80 two hours ago decays to ~64 (happiness) before the +35 of `play` brings it to 99.

**Edge Cases**:
- `lastUpdatedAt` in the future (clock rollback) → treat elapsed time as 0. Never negative-decay (i.e., never increase stat via time travel).
- Very long idle (> 1 month) → stats floor at 0; no NaN, no overflow.

---

### 7.6 Mood Rendering

**Priority**: P0 (MVP)
**Modules**: `PetStatsService.deriveMood` (backend); `MoodBubble` + `PetCanvas` expression variants (frontend)

**User Story**: As a player glancing at the screen, I want the pet's overall wellbeing communicated visually, so that I don't have to parse four separate stat bars to know how it's doing.

**Acceptance Criteria**:
1. The server derives `mood` from the average of the four current stats:
   - avg ≥ 85 → `ecstatic`
   - 70 ≤ avg < 85 → `content`
   - 45 ≤ avg < 70 → `neutral`
   - 25 ≤ avg < 45 → `grumpy`
   - avg < 25 → `miserable`
2. `PetResponse.mood` is always populated.
3. The frontend renders:
   - A mood bubble above the pet containing a word + a small emoji (e.g., "Content ☺").
   - A face variant on the pet SVG matching the mood (eyes open/half-lidded/closed; mouth shape).
4. Mood changes animate: the old bubble fades out, new bubble scales in with spring ease.
5. Tie-breaking: if any single stat is at 0, mood is floored at `grumpy` regardless of the others, to communicate a critical need.

**Technical Notes**:
- Mood is never stored; always derived. Tests assert boundary values (e.g., avg = 85 maps to `content` not `ecstatic`).

**Edge Cases**:
- Newly adopted pet (all stats 80) → `content`.
- One stat at 0, others at 100 → `grumpy` (critical-need floor rule).

---

## 8. Non-Functional Requirements

### 8.1 Performance

- **API p95 latency**: < 200ms for all endpoints when MongoDB is co-located with the API (same region).
- **Frontend home-screen LCP**: < 2.5s on a mid-tier Android phone on a simulated 4G connection (DevTools throttling).
- **Bundle size**: Initial JS payload < 180KB gzipped for the home route (code-split the adopt route).
- **Database**: Every query hits an index. No unindexed scans permitted.

### 8.2 Security

- Input validation via `class-validator` DTOs on every mutation endpoint.
- `helmet` middleware on the NestJS app for secure default headers.
- CORS allow-list configured via `CORS_ORIGIN` env var.
- Rate limit: same action per pet ≤ 1/second (enforced in `PetStatsService`); global per-IP rate limit via `@nestjs/throttler` (e.g., 60 req/min/IP).
- Device IDs are not secrets — they are identifiers, not credentials. Threat model acknowledges that a leaked deviceId grants pet access; this is the accepted MVP trade. Cross-device recovery via real auth is Phase 2.
- No PII collected. No email, no name beyond the pet's name (user-chosen, not identifying).
- HTTPS-only in production.

### 8.3 Error Handling

- Global `HttpExceptionFilter` serializes errors to the uniform shape in §5.1.
- Unhandled exceptions → `500` with a generic message (never leak stack traces to clients).
- Error tracking vendor TBD (see §12). Until decided, log errors to console with structured JSON via `nestjs-pino` or NestJS's built-in logger.
- Frontend: a root `ErrorBoundary` catches render errors and shows a soft "Something went wrong — tap to retry" screen. Mutation errors surface as toast notifications in the pet's voice (e.g., "Hmm, that didn't work — try again?").

### 8.4 Logging & Monitoring

- **Backend log levels**: `error` (exceptions), `warn` (rate-limit hits, 404s), `info` (bootstrap, pet adoption, care actions at sampled rate), `debug` (disabled in prod).
- Log every care action with `{ playerId, action, deltas, newStats }` at `info` level — this is the engagement signal that tells us the MVP is working.
- **Monitoring**: Once the error-tracking vendor is chosen (§12), wire it at backend bootstrap and frontend entry point. Until then, rely on logs.

---

## 9. Third-Party Integrations

None required for MVP.

| Service | Purpose                     | Integration Type | Priority |
| ------- | --------------------------- | ---------------- | -------- |
| Sentry (proposed) | Error tracking (backend + frontend) | SDK              | P1 — pending decision in §12 |

No payment processor, no email service, no file storage, no OAuth providers for MVP.

---

## 10. Future Roadmap

### Phase 1 (MVP)

All features in §7 — bootstrap, adoption, home screen, four care actions, lazy decay, mood rendering.

### Phase 2

- **Pet lifecycle**: aging (baby → child → adult at real-time thresholds), visual evolution per species.
- **Authenticated accounts**: optional email-based auth for cross-device sync and recovery. Preserves the device-ID fast path for first-time users.
- **Browser push notifications**: opt-in Web Push when a stat crosses a need threshold.
- **Error tracking**: lock in Sentry (or alternative) — from §12.

### Phase 3+

- **Mini-games**: `Play` opens a tiny skill game whose performance scales the happiness delta.
- **Inventory**: multiple food types and toys, each with distinct stat-effect profiles.
- **Social / visiting**: see friends' pets, leave treats. Requires real accounts from Phase 2.
- **Death & rebirth loop**: full Tamagotchi mortality once players have evolution and accounts to anchor continuity.

---

## 11. Implementation Order

| Order | Module / Feature                       | Dependencies                  | Complexity |
| ----- | -------------------------------------- | ----------------------------- | ---------- |
| 1     | Backend `PlayerModule` + `DeviceIdGuard` | None (foundation)             | L          |
| 2     | Backend `PetModule` schemas + DTOs     | PlayerModule                  | L          |
| 3     | Backend `PetStatsService` (decay + mood) | Pet schema                    | M          |
| 4     | Backend pet CRUD + actions endpoints   | PetStatsService               | M          |
| 5     | Frontend API client + device-ID boot   | Backend endpoints live        | L          |
| 6     | Frontend `/adopt` route + `AdoptForm`  | API client                    | M          |
| 7     | Frontend `/` route shell + `SkyBackground` + fonts/palette setup | API client, `design-mockup/index.html` as reference | M          |
| 8     | Frontend `PetCanvas` SVG + breathing animation | Home shell                    | M          |
| 9     | Frontend `StatBar` + `MoodBubble`      | PetCanvas                     | M          |
| 10    | Frontend `GlassButton` + care-action mutations | Backend action endpoints, stat bars | M          |
| 11    | End-to-end polish: reaction animations, toasts, error states | All above                     | M          |

---

## 12. Open Questions & Decisions

| Question                                                                          | Context                                                                                             | Decision Needed By                    |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Which error-tracking vendor? (Sentry proposed)                                    | §2.1 lists Sentry as a placeholder; user explicitly undecided at PRD creation                       | Before production deploy              |
| Deployment target for backend and frontend?                                       | §2.1; not discussed. Candidates: Fly.io + Vercel, Railway + Netlify, self-hosted                    | Before production deploy              |
| What's the pet-recovery story when a user clears their browser / switches device? | §3.1 accepts loss as an MVP trade; Phase 2 authenticated accounts solve it — confirm the approach   | Before Phase 2 kickoff                |
| Should Phase 2 evolution require real accounts, or keep device-ID-only?           | §10 Phase 2 bullets imply accounts + evolution ship together; validate this coupling                | Phase 2 planning                      |
| Pet sleep state: is `rest` instantaneous or a timed sleep that locks input?       | §4.2 and §7.4 currently treat `rest` as instantaneous (+45 energy). Consider timed sleep in Phase 2 | Phase 2 planning                      |
