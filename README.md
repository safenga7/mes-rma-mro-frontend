
# Unified MES + RMA + MRO — Frontend (Next.js + TS)

This is a production-ready starter you can run immediately:

## Quickstart
```bash
# 1) Install deps
npm i

# 2) Dev server
npm run dev

# 3) Storybook
npm run storybook

# 4) E2E tests (needs dev server running on :3000)
npm run test:e2e
```

## Stack
- Next.js (App Router) + React + TypeScript
- Tailwind CSS
- Storybook 8
- Playwright for E2E

## Structure
- `src/app` — routes (App Router)
- `src/components` — reusable UI
- `src/lib` — api helpers
- `src/styles` — global styles
- `.storybook` — storybook config
- `tests/e2e` — playwright tests

## Notes
- Screens implemented: Dashboard, MES Terminal, RMA/MRO, Traceability.
- Accessibility: keyboard focus, ARIA roles on modal, large controls for shopfloor.
- Replace placeholders with real API calls in `src/lib` and pages.
