# Council — AI Model Council

A Perplexity-style multi-model intelligence product. Three frontier AI models analyze a query in parallel, then a synthesis chair surfaces agreement, conflict, unique contributions, and a decision-ready analysis with Resolution Engine, Decision Matrix, and Action Plan.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/council run dev` — run the frontend (port 24178)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks + Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind v4, framer-motion, wouter, TanStack Query, shadcn/ui
- API: Express 5, OpenAPI-first (Orval codegen)
- DB: PostgreSQL + Drizzle ORM
- AI: OpenAI integration (gpt-5.1 Analyst, gpt-5.2 Strategist, gpt-5.4 Synthesizer + chair)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `lib/api-client-react/src/generated/` — generated hooks + Zod schemas (do not edit manually)
- `lib/db/src/schema/council.ts` — DB schema: sessions, model responses, syntheses
- `artifacts/api-server/src/lib/council-ai.ts` — 3-model parallel SSE streaming + synthesis prompt
- `artifacts/api-server/src/routes/council/index.ts` — council REST + SSE routes
- `artifacts/council/src/index.css` — design system tokens (light + dark mode)
- `artifacts/council/src/hooks/use-council-stream.ts` — SSE streaming hook
- `artifacts/council/src/components/council/SynthesisPanel.tsx` — full synthesis result layout

## Architecture decisions

- **OpenAPI-first**: All types flow from `openapi.yaml` → codegen → client hooks + server Zod schemas. Never edit generated files.
- **SSE streaming**: Council analysis streams model chunks + synthesis in real-time. The frontend hook assembles state progressively.
- **Synthesis as structured JSON**: The synthesis LLM call returns a rich JSON object (not prose) parsed by the backend before storing + forwarding.
- **Theme tokens**: Light/dark mode uses a full CSS custom property token system (not just class inversion). `--surface-0/1/2/3` for layered panels.
- **Parallel model runs**: All 3 models fire simultaneously via `Promise.all`; assumption extraction runs in parallel per model.

## Product

- **Home**: Hero with query input, example prompts, stat bar, recent sessions
- **Session**: Full analysis result — Loading steps → Council Summary → Agreement Map → Conflict Analysis with WHY → Model Contributions → Resolution Engine → Decision Matrix → Action Plan → Follow-up questions + input
- **History**: Searchable + filterable session list with mode badges
- **Settings**: Theme picker, model config display, analysis behavior info

## Gotchas

- After editing `openapi.yaml`, always run codegen: `pnpm --filter @workspace/api-spec run codegen`
- The `stagger` variants in framer-motion require `Variants` type import — raw `ease: number[]` causes TS errors
- `framer-motion` Variants type: use `"easeOut"` string form, not bezier arrays, for the transition inside a Variants object
- API server port is 8080 (not 5000 despite the template default)
