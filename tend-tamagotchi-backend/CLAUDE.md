# Tend Tamagotchi Backend — Agent Context

> Backend-specific context for Claude Code agents.
> For project-wide context, see ../.claude/CLAUDE.md

## Stack

NestJS 11 + TypeScript 5.7 + MongoDB (Mongoose) + class-validator + class-transformer. Node ≥ 20.

## Project Structure

```
src/
├── player/
│   ├── player.controller.ts       — POST /api/players/bootstrap
│   ├── player.service.ts          — Idempotent create-or-get logic
│   ├── player.module.ts
│   ├── schemas/
│   │   └── player.schema.ts       — Mongoose schema (_id = device UUID)
│   └── dto/                       — (bootstrap needs no body; kept for symmetry)
├── pet/
│   ├── pet.controller.ts          — POST /api/pet, GET /api/pet, POST /api/pet/actions/:action
│   ├── pet.service.ts             — Adoption + read + action orchestration
│   ├── pet-stats.service.ts       — Pure stat-decay, delta application, mood derivation
│   ├── pet.module.ts
│   ├── schemas/
│   │   └── pet.schema.ts          — Mongoose schema with embedded stats sub-doc
│   └── dto/
│       ├── adopt-pet.dto.ts       — { name, species }
│       └── pet-response.dto.ts    — PetResponse shape used by all endpoints
├── common/
│   ├── guards/
│   │   └── device-id.guard.ts     — Reads X-Device-Id, hydrates request.player
│   ├── decorators/
│   │   └── current-player.decorator.ts  — @CurrentPlayer() param decorator
│   ├── filters/
│   │   └── http-exception.filter.ts — Uniform error response shape
│   └── pipes/
├── app.module.ts                  — Wires Mongoose, guards, filters, throttler
└── main.ts                        — Bootstrap: helmet, CORS, ValidationPipe, port
```

## Conventions

### Module Pattern

Every feature module has four things:
1. **Controller** — thin. Routes, DTO validation, calls service, returns DTO.
2. **Service** — business logic. Never touches `Request`/`Response`.
3. **Schema** — Mongoose schema class in `schemas/`. Exported via `MongooseModule.forFeature`.
4. **DTOs** — `class-validator`-decorated classes in `dto/`. One per request body; a separate response DTO per endpoint family.

Services must be unit-testable without a live Mongo. Inject the Mongoose model, mock it in tests.

### Error Handling

- Throw `NestJS` built-ins: `BadRequestException`, `NotFoundException`, `ConflictException`, `UnauthorizedException`, `ThrottlerException`.
- Global `HttpExceptionFilter` serializes to:
  ```json
  { "statusCode": 400, "error": "Bad Request", "message": "...", "path": "/api/pet", "timestamp": "..." }
  ```
- Never leak stack traces in production responses. Log them server-side.

### Validation

- Global `ValidationPipe` with `{ whitelist: true, forbidNonWhitelisted: true, transform: true }`.
- DTOs use `@IsString`, `@Length`, `@IsIn`, etc. from `class-validator`.
- Example:
  ```ts
  export class AdoptPetDto {
    @IsString() @Length(1, 20) @Transform(({ value }) => value?.trim())
    name: string;

    @IsIn(['blob', 'catblob', 'bunnyblob'])
    species: 'blob' | 'catblob' | 'bunnyblob';
  }
  ```

### Database Access

- Mongoose via `@nestjs/mongoose`. Connect at `AppModule` level with `MongooseModule.forRoot(MONGODB_URI)`.
- Schemas use `@Schema({ timestamps: false })` — we manage our own timestamps explicitly (`adoptedAt`, `lastUpdatedAt`) because lazy decay depends on precise control.
- `Player._id` is a **string** (device UUID), not an ObjectId. Declare with `@Prop({ type: String })`.
- Unique indexes declared on the schema (`PetSchema.index({ playerId: 1 }, { unique: true })`).
- No multi-document transactions needed for MVP.

### Authentication & Guards

- `DeviceIdGuard` is global (registered in `AppModule` as `APP_GUARD`).
- On every request:
  1. Read `X-Device-Id` header. Missing → `401`.
  2. Validate UUID format. Malformed → `401`.
  3. For `/api/players/bootstrap`: skip player lookup (endpoint creates the player).
  4. For all other endpoints: load `Player` by `_id`. Not found → `404`. Attach to `request.player`.
- `@CurrentPlayer()` decorator pulls `request.player` into controller params.
- A single `@Public()` decorator marks the health route. No other auth exceptions.

### Stat Decay & Care Actions

`PetStatsService` is the home of all simulation logic. It is **pure** (no DB access) so it's trivially unit-testable. It exposes:

```ts
computeCurrentStats(pet: PetDocument, now: Date): ComputedStats
applyAction(pet: PetDocument, action: Action, now: Date): { updatedStats, appliedDeltas }
deriveMood(stats: ComputedStats): Mood
rateLimitOk(pet: PetDocument, action: Action, now: Date, minGapMs: number): boolean
```

`PetService.applyAction` orchestrates: load pet → rate-limit check → compute current (decayed) stats → apply deltas → persist → return `PetResponse` via `PetStatsService.deriveMood`.

### Rate Limiting

- Global per-IP via `@nestjs/throttler` (60 req/min default — tune later).
- Per-pet per-action via `PetStatsService.rateLimitOk` checked in `PetService.applyAction`. Throw `ThrottlerException` → serialized as `429`.

## Build & Test Commands

| Command             | Purpose                              |
| ------------------- | ------------------------------------ |
| `npm run start:dev` | Start dev server with hot reload     |
| `npm run start`     | Start once (no watch)                |
| `npm run build`     | Compile TS to `dist/`                |
| `npm run start:prod`| Run compiled build                   |
| `npm run lint`      | ESLint across `src/` and `test/`     |
| `npm run format`    | Prettier write                       |
| `npm run test`      | Jest unit tests                      |
| `npm run test:e2e`  | Supertest E2E tests                  |
| `npm run test:cov`  | Coverage report                      |

## Environment Variables

| Variable       | Purpose                                        | Required    |
| -------------- | ---------------------------------------------- | ----------- |
| `MONGODB_URI`  | Mongo connection string                        | Y           |
| `PORT`         | HTTP port (default `3001`)                     | N           |
| `CORS_ORIGIN`  | Comma-separated allowed origins for CORS       | Y           |
| `SENTRY_DSN`   | Sentry DSN (once vendor is locked in)          | N (Phase 2) |
| `NODE_ENV`     | `development` \| `production`                  | Y           |

## Implementation Status

| Module / Service      | Status      | Notes                                             |
| --------------------- | ----------- | ------------------------------------------------- |
| PlayerModule          | Not Started | Start here (foundation for DeviceIdGuard)         |
| DeviceIdGuard         | Not Started | Requires Player schema                            |
| PetModule schemas/DTOs| Not Started | Stat sub-doc structure is the key design choice   |
| PetStatsService       | Not Started | Pure function — unit tests first                  |
| PetModule endpoints   | Not Started | Wires service + stats service + guard             |
| HttpExceptionFilter   | Not Started | Set up early to lock in error shape               |
| Throttler config      | Not Started | Global + per-pet logic in PetStatsService         |
