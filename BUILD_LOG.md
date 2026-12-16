# TokTrim Build Log

## Day 1 (2026-12-16)

- **Hours worked:** ~0.5h
- **Shipped today:**
  - Initialized Next.js App Router project (`next@16.5.2`) with TypeScript, Tailwind CSS, ESLint, `src/` directory, and `@/*` import alias.
  - Installed runtime dependencies (`zod`, `nanoid`, `@upstash/redis`, `@upstash/ratelimit`, `resend`, `@supabase/supabase-js`) and dev dependencies (`vitest`, `vite-tsconfig-paths`, `@types/node@^22`).
  - Added `vitest.config.ts` configured for the `node` environment matching `src/**/*.test.ts`, along with `pretypecheck`, `typecheck`, and `test` scripts in `package.json`.
  - Created `.github/workflows/ci.yml` to run `npm ci`, `npm run lint`, `npm run typecheck`, and `npm test` on pushes and pull requests to `main`.
  - Created `.env.example` with service placeholders and updated `.gitignore` so `.env.local` remains ignored while `.env.example` is tracked.
  - Added `src/lib/` and `src/components/` structure placeholders and `src/lib/smoke.test.ts` (2 passing smoke tests).
- **Learned:**
  - `src/app/layout.tsx` uses Next.js 16's `LayoutProps<"/">` type helper from `.next/types/routes.d.ts`, so `pretypecheck` (`next typegen`) is needed before `tsc --noEmit` on clean CI checkouts.
  - `vitest@5.1.2` requires `@types/node` `^22.0.0 || >=24.0.0`, whereas `create-next-app` defaults to `@types/node@^20`.
  - `create-next-app`'s `.env*` ignore pattern catches `.env.example`, so adding `!.env.example` after `.env.local` in `.gitignore` is required to track the template.
- **Stuck on:** None.
- **Tomorrow:** Implement environment schema validation, core trimming utilities, and initial database/API setup.
