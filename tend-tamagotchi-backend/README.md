# Tend Tamagotchi — Backend

The NestJS 11 API server behind Tend Tamagotchi, a mobile-first virtual-pet web app. This service owns player records, pet adoption, care actions, and the lazy stat-decay simulation that drives the Tamagotchi care loop.

For the full product spec, see [`../.claude/PRD.md`](../.claude/PRD.md). For agent-facing conventions, see [`CLAUDE.md`](./CLAUDE.md).

## Architecture

- **Framework**: NestJS 11 with TypeScript
- **Database**: MongoDB via Mongoose
- **Authentication**: Anonymous device UUIDs via the `X-Device-Id` header. A global `DeviceIdGuard` resolves the header to a `Player` on every request. No passwords, no sessions.
- **Simulation**: Stats decay **lazily** — they're computed from `lastUpdatedAt` timestamps on every read. No cron jobs, no background workers. The pure `PetStatsService` is the whole simulation.
- **Validation**: `class-validator` DTOs + a global `ValidationPipe`.
- **Errors**: Uniform JSON shape via a global `HttpExceptionFilter`.

### Modules

| Module         | Responsibility                                             |
| -------------- | ---------------------------------------------------------- |
| `PlayerModule` | Device-ID bootstrap; idempotent player create-or-get       |
| `PetModule`    | Adoption, pet reads, care actions, decay + mood derivation |
| `common/`      | `DeviceIdGuard`, `HttpExceptionFilter`, decorators, pipes  |

### API (MVP)

| Method | Endpoint                         | Description                                                    |
| ------ | -------------------------------- | -------------------------------------------------------------- |
| POST   | `/api/players/bootstrap`         | Idempotent — create or return the player for the `X-Device-Id` |
| POST   | `/api/pet`                       | Adopt — `{ name, species }`. 409 if a pet already exists       |
| GET    | `/api/pet`                       | Pet with current decayed stats and derived mood                |
| POST   | `/api/pet/actions/:action`       | `:action` ∈ `feed \| play \| clean \| rest`                     |

## Setup

### Prerequisites

- Node.js ≥ 20
- npm ≥ 10
- A MongoDB instance (local or hosted — e.g., Atlas free tier)

### Install

```bash
npm install
```

### Environment

Create a `.env` at the repo root:

```env
MONGODB_URI=mongodb://localhost:27017/tend-tamagotchi
PORT=3001
CORS_ORIGIN=http://localhost:3000
NODE_ENV=development
```

| Variable       | Purpose                                              | Required    |
| -------------- | ---------------------------------------------------- | ----------- |
| `MONGODB_URI`  | Mongo connection string                              | Y           |
| `PORT`         | HTTP port (default `3001`)                           | N           |
| `CORS_ORIGIN`  | Comma-separated allowed frontend origins for CORS    | Y           |
| `SENTRY_DSN`   | Error tracking DSN (once vendor is decided)          | N (Phase 2) |
| `NODE_ENV`     | `development` \| `production`                        | Y           |

## Development

```bash
npm run start:dev     # watch mode (hot reload)
npm run start         # start once, no watch
npm run build         # compile TypeScript to dist/
npm run start:prod    # run the compiled build
```

## Testing

```bash
npm run test          # unit tests (Jest)
npm run test:watch    # unit tests in watch mode
npm run test:e2e      # end-to-end tests (Supertest)
npm run test:cov      # coverage report
```

Focus unit-test coverage on `PetStatsService` — it's the home of all simulation logic (decay, deltas, mood derivation) and pure, so it's trivial to test exhaustively.

## Linting & Formatting

```bash
npm run lint          # ESLint
npm run format        # Prettier write
```

## Deployment

Deployment target is **not yet locked in** (see [`../.claude/PRD.md`](../.claude/PRD.md) §12). Candidates under consideration: Fly.io, Railway, self-hosted. Whichever is chosen, the service is a standard Node.js HTTP server — no unusual infrastructure requirements.

## Built On

This repo was scaffolded from the [NestJS](https://nestjs.com) TypeScript starter. For NestJS-specific tooling (Mau deploys, DevTools, etc.), see the [NestJS documentation](https://docs.nestjs.com).

## License

MIT.
