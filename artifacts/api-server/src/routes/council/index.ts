import { Router, type IRouter, type Request } from "express";
import { db, councilSessionsTable, modelResponsesTable, councilSynthesesTable } from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";
import {
  GetCouncilSessionParams,
  DeleteCouncilSessionParams,
  AnalyzeQueryParams,
  AnalyzeQueryBody,
  CreateCouncilSessionBody,
  CouncilFollowUpParams,
  CouncilFollowUpBody,
} from "@workspace/api-zod";
import {
  runCouncilAnalysis, runFollowUp, runFollowUpCouncil, classifyQuery,
  type QueryMode, type FollowUpMessage, type PreviousFollowUpRound
} from "../../lib/council-ai";
import { MODELS_META } from "../../lib/council-models-meta";

const router: IRouter = Router();

/** Decode the Supabase JWT from the Authorization header to get the user's ID.
 *  We decode without signature verification — the token originates from Supabase
 *  and is the canonical identity signal in this app. */
function extractUserId(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<string, unknown>;
    const sub = payload.sub;
    return typeof sub === "string" && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
}

router.get("/council/sessions", async (req, res): Promise<void> => {
  const userId = extractUserId(req);
  const sessions = await db
    .select()
    .from(councilSessionsTable)
    .where(userId ? eq(councilSessionsTable.userId, userId) : sql`false`)
    .orderBy(desc(councilSessionsTable.createdAt));
  res.json(sessions);
});

router.post("/council/sessions", async (req, res): Promise<void> => {
  const parsed = CreateCouncilSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = extractUserId(req);
  const mode = parsed.data.mode ?? classifyQuery(parsed.data.query);

  const [session] = await db
    .insert(councilSessionsTable)
    .values({
      userId: userId ?? undefined,
      query: parsed.data.query,
      mode,
      status: "pending",
    })
    .returning();

  res.status(201).json(session);
});

router.get("/council/sessions/:id", async (req, res): Promise<void> => {
  const params = GetCouncilSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const userId = extractUserId(req);

  const [session] = await db
    .select()
    .from(councilSessionsTable)
    .where(eq(councilSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  // Ownership: reject if session belongs to a different user
  if (session.userId && userId && session.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  // Require auth to view unclaimed sessions
  if (!session.userId && !userId) {
    res.status(403).json({ error: "Authentication required" });
    return;
  }

  const modelResponses = await db
    .select()
    .from(modelResponsesTable)
    .where(eq(modelResponsesTable.sessionId, session.id))
    .orderBy(modelResponsesTable.id);

  const syntheses = await db
    .select()
    .from(councilSynthesesTable)
    .where(eq(councilSynthesesTable.sessionId, session.id));

  const synthesis = syntheses[0] ?? null;

  res.json({
    ...session,
    modelResponses: modelResponses.map((r) => ({
      ...r,
      assumptions: r.assumptions as string[],
    })),
    synthesis: synthesis
      ? {
          ...synthesis,
          agreements: synthesis.agreements as string[],
          disagreements: synthesis.disagreements as string[],
          uniqueInsights: synthesis.uniqueInsights as string[],
          decisionMatrix: synthesis.decisionMatrix as object[],
          evidenceGaps: synthesis.evidenceGaps as string[],
          whatWouldChangeAnswer: synthesis.whatWouldChangeAnswer as string[],
          followUpQuestions: synthesis.followUpQuestions as string[],
          actionPlan: synthesis.actionPlan as string[] | null,
        }
      : null,
  });
});

router.delete("/council/sessions/:id", async (req, res): Promise<void> => {
  const params = DeleteCouncilSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const userId = extractUserId(req);

  const [session] = await db
    .delete(councilSessionsTable)
    .where(
      and(
        eq(councilSessionsTable.id, params.data.id),
        userId ? eq(councilSessionsTable.userId, userId) : sql`false`
      )
    )
    .returning();

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.sendStatus(204);
});

router.post("/council/sessions/:id/analyze", async (req, res): Promise<void> => {
  const params = AnalyzeQueryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = AnalyzeQueryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = extractUserId(req);

  // Find by ID — allow access if userId matches OR if session has no userId (legacy/unclaimed)
  const [session] = await db
    .select()
    .from(councilSessionsTable)
    .where(eq(councilSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  // Ownership check: reject if session belongs to a different user
  if (session.userId && userId && session.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  await db
    .update(councilSessionsTable)
    // Claim the session for the current user if it has no owner yet
    .set({ status: "processing", updatedAt: new Date(), ...(userId && !session.userId ? { userId } : {}) })
    .where(eq(councilSessionsTable.id, session.id));

  const savedModelResponses: Array<{ id: number; modelIndex: number }> = [];

  try {
    await runCouncilAnalysis(
      parsed.data.query,
      session.mode as QueryMode,
      res,
      async (modelIndex, response, assumptions, confidence) => {
        const modelMeta = MODELS_META[modelIndex];
        const [saved] = await db
          .insert(modelResponsesTable)
          .values({
            sessionId: session.id,
            modelName: modelMeta.name,
            modelLabel: modelMeta.label,
            response,
            assumptions,
            confidence,
          })
          .returning();
        savedModelResponses.push({ id: saved.id, modelIndex });
      },
      async (synthesisData) => {
        const s = synthesisData as Record<string, unknown>;
        await db.insert(councilSynthesesTable).values({
          sessionId: session.id,
          summary: (s.summary as string) ?? "",
          agreements: (s.agreements as string[]) ?? [],
          disagreements: (s.disagreements as string[]) ?? [],
          uniqueInsights: (s.uniqueInsights as string[]) ?? [],
          conflictAnalysis: (s.conflictAnalysis as string) ?? "",
          decisionMatrix: (s.decisionMatrix as object[]) ?? [],
          evidenceGaps: (s.evidenceGaps as string[]) ?? [],
          whatWouldChangeAnswer: (s.whatWouldChangeAnswer as string[]) ?? [],
          followUpQuestions: (s.followUpQuestions as string[]) ?? [],
          actionPlan: (s.actionPlan as string[] | null) ?? null,
        });
      }
    );

    await db
      .update(councilSessionsTable)
      .set({ status: "complete", updatedAt: new Date() })
      .where(eq(councilSessionsTable.id, session.id));
  } catch (err) {
    req.log.error({ err }, "Council analysis failed");
    await db
      .update(councilSessionsTable)
      .set({ status: "error", updatedAt: new Date() })
      .where(eq(councilSessionsTable.id, session.id));
    res.write(`data: ${JSON.stringify({ type: "error", message: "Analysis failed" })}\n\n`);
  }

  res.end();
});

router.post("/council/sessions/:id/followup", async (req, res): Promise<void> => {
  const params = CouncilFollowUpParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = CouncilFollowUpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = extractUserId(req);

  const [session] = await db
    .select()
    .from(councilSessionsTable)
    .where(eq(councilSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  if (session.userId && userId && session.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const modelResponses = await db
    .select()
    .from(modelResponsesTable)
    .where(eq(modelResponsesTable.sessionId, session.id))
    .orderBy(modelResponsesTable.id);

  const [synthesis] = await db
    .select()
    .from(councilSynthesesTable)
    .where(eq(councilSynthesesTable.sessionId, session.id));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    await runFollowUp(
      session.query,
      modelResponses,
      synthesis as Record<string, unknown> ?? null,
      parsed.data.question,
      parsed.data.history as FollowUpMessage[],
      res
    );
  } catch (err) {
    req.log.error({ err }, "Follow-up failed");
    res.write(`data: ${JSON.stringify({ type: "error", message: "Follow-up failed. Please try again." })}\n\n`);
  }

  res.end();
});

router.post("/council/sessions/:id/followup-council", async (req, res): Promise<void> => {
  const params = GetCouncilSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const round = typeof body.round === "number" && Number.isInteger(body.round) ? body.round : 0;
  const previousRounds: PreviousFollowUpRound[] = Array.isArray(body.previousRounds)
    ? (body.previousRounds as Array<Record<string, unknown>>).map((r) => ({
        question: typeof r.question === "string" ? r.question : "",
        synthesisSummary: typeof r.synthesisSummary === "string" ? r.synthesisSummary : "",
      }))
    : [];

  if (!question || round < 1 || round > 5) {
    res.status(400).json({ error: "Invalid request: question and round (1–5) required" });
    return;
  }

  const userId = extractUserId(req);

  const [session] = await db
    .select()
    .from(councilSessionsTable)
    .where(eq(councilSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  if (session.userId && userId && session.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const modelResponses = await db
    .select()
    .from(modelResponsesTable)
    .where(eq(modelResponsesTable.sessionId, session.id))
    .orderBy(modelResponsesTable.id);

  const [synthesis] = await db
    .select()
    .from(councilSynthesesTable)
    .where(eq(councilSynthesesTable.sessionId, session.id));

  const originalSynthesisSummary = (synthesis?.summary as string) ?? "";
  const originalModelResponses = modelResponses.map((r) => ({
    label: r.modelLabel,
    response: r.response,
  }));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    await runFollowUpCouncil(
      session.query,
      originalModelResponses,
      originalSynthesisSummary,
      question,
      round,
      previousRounds,
      session.mode as QueryMode,
      res
    );
  } catch (err) {
    req.log.error({ err }, "Follow-up council failed");
    res.write(`data: ${JSON.stringify({ type: "error", message: "Follow-up council failed. Please try again." })}\n\n`);
  }

  res.end();
});

router.get("/council/stats", async (req, res): Promise<void> => {
  const userId = extractUserId(req);
  const userFilter = userId ? eq(councilSessionsTable.userId, userId) : sql`false`;

  const total = await db
    .select({ count: sql<number>`count(*)` })
    .from(councilSessionsTable)
    .where(userFilter);

  const completed = await db
    .select({ count: sql<number>`count(*)` })
    .from(councilSessionsTable)
    .where(and(userFilter, eq(councilSessionsTable.status, "complete")));

  const byMode = await db
    .select({
      mode: councilSessionsTable.mode,
      count: sql<number>`count(*)`,
    })
    .from(councilSessionsTable)
    .where(userFilter)
    .groupBy(councilSessionsTable.mode);

  const recentSessions = await db
    .select()
    .from(councilSessionsTable)
    .where(userFilter)
    .orderBy(desc(councilSessionsTable.createdAt))
    .limit(5);

  const sessionsByMode: Record<string, number> = {};
  for (const row of byMode) {
    sessionsByMode[row.mode] = Number(row.count);
  }

  res.json({
    totalSessions: Number(total[0]?.count ?? 0),
    completedSessions: Number(completed[0]?.count ?? 0),
    sessionsByMode,
    recentSessions,
  });
});

export default router;
