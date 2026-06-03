---
name: Follow-up Council architecture
description: How the multi-round follow-up council system works — streaming, state, and design constraints
---

## The pattern

`FollowUpCouncil` component manages up to 5 rounds of full-council re-analysis. Each round runs all 3 models (Analyst/Strategist/Synthesizer) in parallel, then a GPT-5.4 synthesis chair, using the SAME SSE event format as the main council (`model_start`, `model_chunk`, `model_done`, `synthesis_start`, `synthesis_chunk`, `synthesis_done`, `done`).

**Why:** This means the backend `runFollowUpCouncil` shares the exact streaming infrastructure with `runCouncilAnalysis` — no new event format needed.

## Backend route

`POST /api/council/sessions/:id/followup-council` — body: `{ question, round, previousRounds: [{question, synthesisSummary}] }`. The route fetches original model responses + synthesis from DB; the frontend never sends them.

## Frontend state

Each round is a `FollowUpRound` object with `models: {[0,1,2]: ModelState}`, `synthesisText`, `synthesis: CouncilSynthesis | null`, `synthesisStatus`, `status`. Rounds array grows downward. Functional `setRounds` updates prevent stale closures.

## Synthesis cast

Follow-up synthesis from LLM has no DB fields. Cast with stub: `{ ...data.synthesis, id: 0, sessionId, createdAt: new Date().toISOString() } as CouncilSynthesis` so `SynthesisPanel` can render it normally.

## SynthesisPanel follow-up chips

`onFollowUpClick` is now optional in SynthesisPanel. When undefined, the "Ask a follow-up" chips section is hidden. FollowUpCouncil passes it only for the LAST complete round (to prevent chip overload from older rounds).

## 4-source follow-up questions

Both main synthesis and follow-up synthesis generate questions with these prefixes: `CONFLICT:`, `ASSUMPTION:`, `EVIDENCE:`, `SCENARIO:`. Frontend parses them with `parseFollowUpQuestion()` and renders colored badge chips. Plain strings (no prefix) are handled gracefully with empty source.

## Shared markdown renderer

`artifacts/council/src/lib/markdown.tsx` exports `parseInline` and `MarkdownContent`. Import this everywhere instead of react-markdown (ESM bundling issue with v10) or inline duplication.

## How to apply

When adding new streaming endpoints, reuse the model_start/chunk/done/synthesis_start/chunk/done/done event pattern. When adding new SynthesisPanel usages outside main session, pass `onFollowUpClick` only when another round is possible.
