# Tend Tamagotchi — Frontend

The mobile-first web client for Tend Tamagotchi, a virtual-pet app where you adopt a pet, check on it throughout the day, and perform quick care actions (feed, play, clean, rest) to keep its stats healthy.

Built with Vite, React 19, TypeScript, TanStack Start/Router/Query, and Tailwind CSS 4.

For the full product spec, see [`../.claude/PRD.md`](../.claude/PRD.md). For agent-facing conventions and the aesthetic direction, see [`CLAUDE.md`](./CLAUDE.md). The canonical visual reference for the home screen is [`design-mockup/index.html`](./design-mockup/index.html) — open it in a browser at a mobile viewport width (390×844) to see the target aesthetic.

## Architecture

- **Framework**: React 19 + TanStack Start (SSR-capable Vite framework)
- **Routing**: TanStack Router with file-based routes in `src/routes/`
- **Server state**: TanStack Query is the single source of truth (`['player']`, `['pet']` keys)
- **Client state**: local component state only — no Zustand/Redux/Context for MVP
- **Styling**: Tailwind CSS 4 utility-first, with a `@theme` block in `src/styles.css` for the aesthetic palette
- **Authentication**: Anonymous device UUID, generated client-side and persisted in `localStorage` under `tend:deviceId`. Sent as `X-Device-Id` header on every API call.

### Routes (MVP)

| Route     | Purpose                                                  |
| --------- | -------------------------------------------------------- |
| `/`       | Home — pet render, stat bars, four care action buttons   |
| `/adopt`  | One-time pet creation — name input + species picker      |

On boot, the root route calls the backend's `/api/players/bootstrap` and redirects based on whether the player already has a pet.

### Aesthetic

**Soft claymation / 3D cute.** Pastel dusk-gradient skies, clay-rendered pet with ambient soft shadows, glassy rounded buttons, handwritten display font (Caveat Brush) paired with a rounded body font (Nunito). See [`design-mockup/index.html`](./design-mockup/index.html) for the concrete reference.

## Setup

### Prerequisites

- Node.js ≥ 20
- npm ≥ 10 (or pnpm — repo uses `pnpm.onlyBuiltDependencies`)
- The backend running locally (see `../tend-tamagotchi-backend/README.md`)

### Install

```bash
npm install
```

### Environment

Create a `.env` at the repo root:

```env
VITE_API_URL=http://localhost:3001
```

| Variable        | Purpose                            | Required |
| --------------- | ---------------------------------- | -------- |
| `VITE_API_URL`  | Backend base URL                   | Y        |

## Development

```bash
npm run dev        # Vite dev server on http://localhost:3000
npm run build      # Production build
npm run preview    # Preview production build locally
```

Open the app in a mobile viewport (DevTools device mode, iPhone 14 preset works well) — this is a mobile-first app and desktop is a secondary concern.

## Testing

```bash
npm run test       # Vitest
```

Focus test coverage on hooks (`useDeviceId`, care action mutations) and pure UI logic. Visual regression and E2E are deferred past MVP.

## Linting & Formatting

```bash
npm run lint       # ESLint (@tanstack/eslint-config)
npm run format     # Prettier write
npm run check      # Lint + format check (CI gate)
```

## File-Based Routing

TanStack Router auto-discovers routes from `src/routes/`. To add a route, add a file there. The router module regenerates on dev-server reload.

More: [TanStack Router docs](https://tanstack.com/router).

## Styling

Tailwind CSS 4 is wired via `@tailwindcss/vite`. The aesthetic palette lives in a `@theme` block at the top of `src/styles.css` — reference tokens via utility classes (e.g., `bg-sky-top`, `text-ink`).

## Design Mockup

A standalone HTML aesthetic reference lives at [`design-mockup/index.html`](./design-mockup/index.html). It is **not** part of the production bundle — it's a zero-dependency static file you open in a browser to see what the home screen should look like. Treat it as the canonical visual target when implementing or revising the React home screen.

## Learn More

- [TanStack Start](https://tanstack.com/start)
- [TanStack Router](https://tanstack.com/router)
- [TanStack Query](https://tanstack.com/query)
- [Tailwind CSS 4](https://tailwindcss.com)
