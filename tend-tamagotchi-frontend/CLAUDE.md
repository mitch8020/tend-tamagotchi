# Tend Tamagotchi Frontend — Agent Context

> Frontend-specific context for Claude Code agents.
> For project-wide context, see ../.claude/CLAUDE.md

## Stack

Vite + React 19 + TypeScript + TanStack Start + TanStack Router + TanStack Query + Tailwind CSS 4. Vitest for tests. Lucide React for icons (used sparingly — custom SVG dominates the aesthetic).

## Project Structure

```
src/
├── api/
│   ├── client.ts                  — fetch wrapper; injects X-Device-Id header
│   ├── player.ts                  — POST /api/players/bootstrap
│   └── pet.ts                     — GET/POST /api/pet, POST /api/pet/actions/:action
├── components/
│   ├── common/
│   │   ├── GlassButton.tsx        — Reusable glassy rounded action button
│   │   ├── StatBar.tsx            — Animated fill bar with alert state
│   │   └── SkyBackground.tsx      — Full-viewport pastel dusk gradient + grain
│   ├── pet/
│   │   ├── PetCanvas.tsx          — SVG pet with breathing animation + species variant + mood face
│   │   ├── MoodBubble.tsx         — Floating mood indicator above pet
│   │   └── CareActions.tsx        — 4-button care action row
│   └── adopt/
│       ├── AdoptForm.tsx          — Name input + species picker + adopt button
│       └── SpeciesPicker.tsx      — Horizontally-scrolling species options
├── hooks/
│   ├── useDeviceId.ts             — Read/mint deviceId in localStorage
│   ├── usePlayer.ts               — useQuery for ['player']
│   ├── usePet.ts                  — useQuery for ['pet']
│   └── useCareAction.ts           — useMutation for care actions (optimistic)
├── routes/
│   ├── __root.tsx                 — Root shell: fonts, SkyBackground, QueryClientProvider
│   ├── index.tsx                  — Home route (/)
│   └── adopt.tsx                  — Adopt route (/adopt)
├── lib/
│   ├── queryClient.ts             — TanStack Query client config
│   └── motion.ts                  — Shared spring/ease tokens
├── styles.css                     — Tailwind + @theme palette + font imports
├── router.tsx                     — TanStack Router setup
└── main.tsx                       — Entry point

design-mockup/
└── index.html                     — Canonical aesthetic reference (standalone HTML)
```

## Conventions

### Component Pattern

- Function components, typed props with `type` (not `interface`).
- One component per file. Filename PascalCase; default export matches filename.
- Feature components live under `components/<feature>/`; shared primitives under `components/common/`.
- Children-via-props for composition, not `cloneElement`. No render props in MVP — TanStack Query's children-as-function is the exception.

### Data Fetching

- **TanStack Query** owns all server state. Query keys are flat tuples: `['player']`, `['pet']`.
- **Mutations** use `useMutation` with `onMutate` (optimistic cache update), `onError` (revert), `onSettled` (invalidate).
- Care actions optimistically apply the expected delta to `['pet']`, then overwrite with server's authoritative response.
- **No loaders** on TanStack Router routes for MVP — Query is enough. Routes handle redirects based on `hasPet`.
- Refetch: `refetchOnWindowFocus: true`, `refetchInterval: 60_000` on the pet query while tab is visible.

### Styling

- **Tailwind CSS 4** utility-first with a `@theme` block in `styles.css` defining the aesthetic palette as design tokens. Reference them in utilities (e.g., `bg-sky-top`, `text-ink`).
- **No CSS modules**, no styled-components, no Emotion. Tailwind + the rare `style={{ ... }}` for computed values (e.g., stat-bar fill width).
- Mobile-first: design for 390px width, scale up via media queries sparingly. Max content width on desktop (centered).

### Routing

- TanStack Router file-based routes. `__root.tsx` sets up the root shell.
- Redirect logic lives in the root `beforeLoad`: after player bootstrap, if `hasPet === false` and pathname isn't `/adopt`, redirect to `/adopt`. If `hasPet === true` and pathname is `/adopt`, redirect to `/`.
- No lazy loading for MVP — only two routes, both small.

### Forms

- Adopt form is the only form. Native `<input>` + local `useState`. No form library for a single-field form.
- Validation: client-side inline (length, empty). Server-side is authoritative.
- Submit disabled until valid + not-pending.

### Error Handling

- Root `ErrorBoundary` in `__root.tsx` catches render errors → soft "Something went wrong — tap to retry" screen.
- Query errors: TanStack Query retries automatically (default 3×). Final failure surfaces as a themed toast.
- Mutation errors: revert optimistic update, show a toast in the "pet's voice" ("Hmm, that didn't work — try again?").

## Aesthetic Direction — soft claymation / 3D cute

This is **first-class**, not a footnote. Every frontend change should preserve this vision. The canonical visual reference is `design-mockup/index.html` — open it in a browser before committing changes to the home screen.

### Concept

Pastel dusk-gradient skies, 3D clay-shaded pet with soft ambient shadows, glassy rounded buttons with subtle inner highlights, handwritten display font paired with a refined rounded body font. Premium, toy-like, tactile. Touch-first targets (min 48×48).

### Typography

- **Display**: **Caveat Brush** (Google Fonts) — pet name, large headings, mood bubble text.
- **Body**: **Nunito** (Google Fonts) — stat labels, button labels, UI copy.
- Loaded via `@import` at the top of `styles.css` (or `<link>` in `__root.tsx` head).
- **Do NOT substitute** Inter, Roboto, Arial, or system-ui. The whole aesthetic depends on these specific choices.

### Palette (CSS variables in `styles.css` `@theme` block)

```css
@theme {
  --color-sky-top: #FFE0EC;        /* dusky pink (top of gradient) */
  --color-sky-bottom: #C5B3E6;     /* lavender (bottom of gradient) */
  --color-clay-warm: #FFB5A7;      /* pet highlight side */
  --color-clay-cool: #B5C9E8;      /* pet shadow side */
  --color-button-glass: rgba(255, 255, 255, 0.55);
  --color-button-glass-edge: rgba(255, 255, 255, 0.85);
  --color-accent: #FF6B9D;         /* care-needed alert */
  --color-ink: #3B2E4A;            /* primary text */
  --color-ink-soft: #6B5E7A;       /* secondary text */
}
```

### Motion

- **Pet idle breathing**: 2.4s ease-in-out, scale 1.00 → 1.03, loop.
- **Button press**: scale 0.94 + shadow collapse, 120ms out / 180ms back with spring.
- **Stat-bar fill animation**: bouncy spring — `cubic-bezier(0.34, 1.56, 0.64, 1)`, 600ms.
- **Page load stagger**: stat bars animate in with `animation-delay` 0ms / 80ms / 160ms / 240ms.
- **Mood transitions**: old bubble fades out 150ms; new bubble scales 0.8 → 1 with spring, 300ms.
- **Reaction animations** (on care actions): ≤ 800ms, non-blocking — wiggle (feed), bounce (play), sparkle overlay (clean), droopy eyelids (rest).

### Visual Details

- **Grain overlay** on the whole canvas: SVG `<feTurbulence>` noise filter, `opacity: 0.04`, pointer-events: none.
- **Pet rendering**: layered SVG. Body = radial gradient (warm highlight top-left, cool shadow bottom-right). Face = simple shapes (ovals for eyes, curve for mouth) overlaid. Species differentiated by silhouette + ear shapes + a single accent color tweak.
- **Glass buttons**: `backdrop-filter: blur(12px)`, translucent white fill, subtle inner top highlight (inset box-shadow white), outer soft shadow. Label in Nunito semibold, optional emoji prefix.
- **Stat bars**: pill-shaped glass track, fill uses a soft gradient (stat-specific tint but gentle). Label floats above the bar in Nunito small-caps.

### Things to Avoid

- Generic AI aesthetics: purple-on-white gradients, Inter/Roboto/system-ui, tight sans-serif headings, flat-color backgrounds, hard-edged rectangular buttons.
- Heavy drop shadows. Prefer soft, ambient, diffused shadows.
- Over-animating. Motion should feel alive, not frantic. One breathing pet, one reacting pet — don't animate everything at once.

## Build & Test Commands

| Command           | Purpose                                |
| ----------------- | -------------------------------------- |
| `npm run dev`     | Start Vite dev server on port 3000     |
| `npm run build`   | Production build                       |
| `npm run preview` | Preview production build locally       |
| `npm run test`    | Run Vitest tests                       |
| `npm run lint`    | ESLint                                 |
| `npm run format`  | Prettier write                         |
| `npm run check`   | Lint + format check (CI gate)          |

## Environment Variables

| Variable        | Purpose                                   | Required |
| --------------- | ----------------------------------------- | -------- |
| `VITE_API_URL`  | Backend base URL (e.g., `http://localhost:3001`) | Y        |

## Implementation Status

| Feature Area                        | Status      | Notes                                              |
| ----------------------------------- | ----------- | -------------------------------------------------- |
| Fonts + palette setup in styles.css | Not Started | Gate for everything visual                         |
| API client + device-ID boot         | Not Started | `useDeviceId`, `api/client.ts`                     |
| `/adopt` route                      | Not Started | AdoptForm + SpeciesPicker                          |
| `/` route shell                     | Not Started | SkyBackground + layout                             |
| PetCanvas SVG                       | Not Started | Species variants + mood face variants              |
| StatBar component                   | Not Started | Alert state + animated fill                        |
| GlassButton component               | Not Started | Press spring + hover state                         |
| MoodBubble component                | Not Started | Transition animation                               |
| Care action mutations               | Not Started | Optimistic updates, toast on error                 |
| Reaction animations on care actions | Not Started | Keyframes per action                               |
