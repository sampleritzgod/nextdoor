# HomeCircle

India's Trusted Private Community Network — built for scale.

## Tech Stack

- **Next.js 16** (App Router) + **React 19**
- **TypeScript** + **Tailwind CSS v4**
- **shadcn/ui** + **Framer Motion**
- **Supabase** (auth & database)
- **TanStack Query** + **Zustand**
- **React Hook Form** + **Zod**

## Getting Started

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Architecture

Feature-based Clean Architecture. Each feature is isolated under `src/features/` with four layers:

| Layer | Folder | Responsibility |
|-------|--------|----------------|
| Domain | `domain/` | Entities, value objects, repository interfaces |
| Application | `application/` | Use cases, hooks, Zustand stores |
| Infrastructure | `infrastructure/` | Supabase queries, API clients |
| Presentation | `presentation/` | React components |

Routes live in `src/app/` as thin shells that compose feature modules.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |
| `npm run typecheck` | TypeScript check |

## License

Private — All rights reserved.
