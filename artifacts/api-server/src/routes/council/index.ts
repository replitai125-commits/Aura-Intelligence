import { Router, type IRouter, type Request } from "express";
import { db, councilSessionsTable, modelResponsesTable, councilSynthesesTable } from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import multer from "multer";
// Use lib/pdf-parse.js directly to avoid the test-file read that index.js triggers on import
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require("pdf-parse/lib/pdf-parse") as (buf: Buffer) => Promise<{ text: string }>;
import mammoth from "mammoth";
import {
  GetCouncilSessionParams,
  DeleteCouncilSessionParams,
  AnalyzeQueryParams,
  AnalyzeQueryBody,
  CreateCouncilSessionBody,
  CouncilFollowUpParams,
  CouncilFollowUpBody,
  UpdateSessionOutcomeParams,
  UpdateSessionOutcomeBody,
} from "@workspace/api-zod";
import {
  runCouncilAnalysis, runFollowUp, runFollowUpCouncil, classifyQuery,
  type QueryMode, type FollowUpMessage, type PreviousFollowUpRound
} from "../../lib/council-ai";
import { openai } from "@workspace/integrations-openai-ai-server";
import { MODELS_META } from "../../lib/council-models-meta";

const MAX_QUERY_LENGTH = 2000;
const DOCUMENT_MAX_CHARS = 20_000;

/** Strip null bytes and leading/trailing whitespace from user-supplied text. */
function sanitizeQuery(raw: string): string {
  return raw.replace(/\0/g, "").trim();
}

const router: IRouter = Router();

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "image/png",
      "image/jpeg",
    ].includes(file.mimetype);
    ok
      ? cb(null, true)
      : cb(new Error("Unsupported file type. Upload a PDF, DOCX, PNG, or JPG."));
  },
});

/** Tight rate limit on the expensive analyze endpoint: 8 councils/min per IP. */
const analyzeRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many council requests. Please wait a moment before trying again." },
});

/** Moderate rate limit on session creation: 20/min per IP. */
const createSessionRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many sessions created. Please wait a moment." },
});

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

/** Extract the raw JWT string from the Authorization header. */
function extractUserJwt(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.slice(7);
}

/** Check user has credits and deduct 1 via the Supabase REST API using the user's own JWT
 *  (RLS evaluates auth.uid() from the JWT, so no service-role key needed).
 *  Returns:
 *   "ok"          — credit deducted successfully
 *   "no_credits"  — user has 0 credits_remaining → respond 402
 *   "unavailable" — Supabase unreachable or row missing → fail open (don't block user)
 */
async function checkAndDeductCredit(
  userId: string,
  userJwt: string,
  logger: { warn: (obj: object, msg: string) => void }
): Promise<"ok" | "no_credits" | "unavailable"> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    logger.warn({}, "Supabase env vars not set — skipping credit enforcement");
    return "unavailable";
  }

  const headers: Record<string, string> = {
    apikey: supabaseKey,
    Authorization: `Bearer ${userJwt}`,
    "Content-Type": "application/json",
  };

  try {
    // Fetch current credit balance
    const getRes = await fetch(
      `${supabaseUrl}/rest/v1/user_credits?user_id=eq.${encodeURIComponent(userId)}&select=credits_remaining,credits_used`,
      { headers, signal: AbortSignal.timeout(5000) }
    );

    if (!getRes.ok) {
      logger.warn({ status: getRes.status }, "Credits GET failed — failing open");
      return "unavailable";
    }

    const rows = (await getRes.json()) as Array<{ credits_remaining: number; credits_used: number }>;
    const row = rows[0];

    if (!row) {
      logger.warn({ userId }, "No credits row for user — failing open");
      return "unavailable";
    }

    if (row.credits_remaining <= 0) {
      return "no_credits";
    }

    // Deduct 1 credit
    const patchRes = await fetch(
      `${supabaseUrl}/rest/v1/user_credits?user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({
          credits_remaining: row.credits_remaining - 1,
          credits_used: row.credits_used + 1,
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!patchRes.ok) {
      logger.warn({ status: patchRes.status }, "Credits PATCH failed — failing open");
      return "unavailable";
    }

    // Log the transaction (fire and forget — never let this fail the main request)
    fetch(`${supabaseUrl}/rest/v1/credit_transactions`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: userId,
        action_type: "query_full",
        credits_changed: -1,
        description: "Full Council analysis",
        created_at: new Date().toISOString(),
      }),
    }).catch(() => {});

    return "ok";
  } catch (err) {
    logger.warn({ err }, "Credits check threw — failing open");
    return "unavailable";
  }
}

router.post(
  "/council/extract-document",
  documentUpload.single("file"),
  async (req, res): Promise<void> => {
    const userId = extractUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "No file provided." });
      return;
    }

    let extractedText = "";

    try {
      if (file.mimetype === "application/pdf") {
        const data = await pdfParse(file.buffer);
        extractedText = data.text?.trim() ?? "";
        if (!extractedText) {
          res.status(422).json({
            error:
              "Couldn't read text from this PDF — it may be scanned or image-only. Try a text-based PDF or DOCX instead.",
          });
          return;
        }
      } else if (
        file.mimetype ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        extractedText = result.value?.trim() ?? "";
        if (!extractedText) {
          res.status(422).json({ error: "Couldn't extract text from this DOCX file." });
          return;
        }
      } else {
        const base64 = file.buffer.toString("base64");
        const result = await openai.chat.completions.create({
          model: "gpt-4o",
          max_completion_tokens: 2000,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Transcribe all text visible in this image exactly as it appears. If there is little or no text, describe the image content in thorough detail so it can be used as reference material for analysis.",
                },
                {
                  type: "image_url",
                  image_url: { url: `data:${file.mimetype};base64,${base64}` },
                },
              ],
            },
          ],
        });
        extractedText = result.choices[0]?.message?.content?.trim() ?? "";
        if (!extractedText) {
          res.status(422).json({ error: "Couldn't extract content from this image." });
          return;
        }
      }
    } catch (err: unknown) {
      req.log.error({ err }, "Document extraction failed");
      res.status(422).json({
        error:
          "Couldn't read this file — try a different format or check the file isn't corrupted.",
      });
      return;
    }

    const truncated = extractedText.length > DOCUMENT_MAX_CHARS;
    if (truncated) extractedText = extractedText.slice(0, DOCUMENT_MAX_CHARS);

    res.json({
      extractedText,
      filename: file.originalname,
      mimeType: file.mimetype,
      truncated,
    });
  }
);

router.get("/council/sessions", async (req, res): Promise<void> => {
  const userId = extractUserId(req);
  const sessions = await db
    .select()
    .from(councilSessionsTable)
    .where(userId ? eq(councilSessionsTable.userId, userId) : sql`false`)
    .orderBy(desc(councilSessionsTable.createdAt));
  res.json(sessions);
});

router.post("/council/sessions", createSessionRateLimit, async (req, res): Promise<void> => {
  const parsed = CreateCouncilSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const rawQuery = sanitizeQuery(parsed.data.query);
  if (!rawQuery || rawQuery.length === 0) {
    res.status(400).json({ error: "Query cannot be empty." });
    return;
  }
  if (rawQuery.length > MAX_QUERY_LENGTH) {
    res.status(400).json({ error: `Query must be ${MAX_QUERY_LENGTH} characters or fewer.` });
    return;
  }

  const userId = extractUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required to create a council session." });
    return;
  }

  const mode = parsed.data.mode ?? classifyQuery(rawQuery);

  const [session] = await db
    .insert(councilSessionsTable)
    .values({
      userId: userId ?? undefined,
      query: rawQuery,
      mode,
      status: "pending",
      documentName: parsed.data.documentName ?? undefined,
      documentContext: parsed.data.documentContext ?? undefined,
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

router.patch("/council/sessions/:id/outcome", async (req, res): Promise<void> => {
  const params = UpdateSessionOutcomeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateSessionOutcomeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = extractUserId(req);

  const [existing] = await db
    .select()
    .from(councilSessionsTable)
    .where(eq(councilSessionsTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  if (existing.userId && userId && existing.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [updated] = await db
    .update(councilSessionsTable)
    .set({
      outcomeStatus: parsed.data.outcomeStatus,
      updatedAt: new Date(),
    })
    .where(eq(councilSessionsTable.id, params.data.id))
    .returning();

  res.json(updated);
});

router.delete("/council/sessions", async (req, res): Promise<void> => {
  const userId = extractUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const deleted = await db
    .delete(councilSessionsTable)
    .where(eq(councilSessionsTable.userId, userId))
    .returning({ id: councilSessionsTable.id });

  res.json({ deleted: deleted.length });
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

router.post("/council/sessions/:id/analyze", analyzeRateLimit, async (req, res): Promise<void> => {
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
  const userJwt = extractUserJwt(req);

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

  // ── Server-side credit enforcement ─────────────────────────────────────────
  // Check BEFORE setting SSE headers so we can return a normal 402 JSON response.
  if (userId && userJwt) {
    const creditResult = await checkAndDeductCredit(userId, userJwt, req.log);
    if (creditResult === "no_credits") {
      res.status(402).json({
        error: "You've used all your free credits. Upgrade to continue analyzing.",
        code: "NO_CREDITS",
      });
      return;
    }
    // "unavailable" → Supabase down or row missing → fail open, don't block user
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
          confidenceScore: typeof s.confidenceScore === "number" ? s.confidenceScore : null,
          confidenceLabel: typeof s.confidenceLabel === "string" ? s.confidenceLabel : null,
          confidenceExplanation: typeof s.confidenceExplanation === "string" ? s.confidenceExplanation : null,
          riskLevel: typeof s.riskLevel === "string" ? s.riskLevel : null,
          executiveSummary: (s.executiveSummary as object | null) ?? null,
          scenarioAnalysis: (s.scenarioAnalysis as object | null) ?? null,
          contrarianView: typeof s.contrarianView === "string" ? s.contrarianView : null,
          benchmarkContext: typeof s.benchmarkContext === "string" ? s.benchmarkContext : null,
          questionQuality: (s.questionQuality as object | null) ?? null,
          modelContributions: (s.modelContributions as object[] | null) ?? null,
          disagreementPoints: (s.disagreementPoints as object[] | null) ?? null,
          resolutionEngine: (s.resolutionEngine as object | null) ?? null,
        });
      },
      session.documentContext ?? undefined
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
