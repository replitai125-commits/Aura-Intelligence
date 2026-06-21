import { openai } from "@workspace/integrations-openai-ai-server";
import type { Response } from "express";

// ── Per-model confidence scoring ──────────────────────────────────────────────
// Derives a 0–1 confidence score from the model's own response text and the
// assumptions it embedded — NOT a random number.
function computeModelConfidence(response: string, assumptions: string[]): number {
  let score = 0.80;

  // Factor 1: Response depth — longer = more thorough analysis
  if (response.length > 1200) score += 0.04;
  else if (response.length < 350) score -= 0.07;

  // Factor 2: Assumption count — each assumption is a known unknown
  score -= Math.min(assumptions.length * 0.035, 0.15);

  // Factor 3: Hedging language — the model signalling its own uncertainty
  const hedgeMatches = response.match(
    /\b(uncertain|unclear|hard to (say|predict|know|assess)|difficult to (assess|determine|say)|might depend|unclear (if|whether)|hard to predict|insufficient (data|information|evidence)|not enough (data|information)|without more (context|information|data)|varies significantly)\b/gi
  ) ?? [];
  score -= Math.min(hedgeMatches.length * 0.03, 0.12);

  // Factor 4: Confident language — the model asserting well-supported conclusions
  const confidentMatches = response.match(
    /\b(clearly|definitely|certainly|strongly (recommend|advise|suggest)|highly (likely|probable)|evidence (strongly|clearly) (supports|suggests)|well-established|consistently)\b/gi
  ) ?? [];
  score += Math.min(confidentMatches.length * 0.015, 0.06);

  return Math.round(Math.max(0.42, Math.min(0.97, score)) * 100) / 100;
}

export type QueryMode =
  | "factual_verification"
  | "strategic_decision"
  | "creative_ideation"
  | "trade_off_analysis"
  | "planning_execution";

export interface ModelConfig {
  name: string;
  label: string;
  model: string;
  systemPrompt: string;
}

const MODELS: ModelConfig[] = [
  {
    name: "analyst",
    label: "Analyst",
    model: "gpt-4.1",
    systemPrompt:
      "You are a rigorous analytical thinker. You examine questions through the lens of evidence, data, and logical structure. You identify what is known, what is assumed, and what is uncertain. Be direct, precise, and transparent about confidence levels. Write in clear structured paragraphs. Aim for depth and specificity, not breadth.",
  },
  {
    name: "strategist",
    label: "Strategist",
    model: "gpt-4o",
    systemPrompt:
      "You are a senior strategic advisor with expertise in decision-making under uncertainty. You focus on second-order effects, hidden trade-offs, stakeholder dynamics, timing, and long-term consequences. You surface assumptions others miss and challenge the framing of questions when warranted. Be direct and opinionated — a good strategist doesn't hedge everything.",
  },
  {
    name: "synthesizer",
    label: "Synthesizer",
    model: "gpt-4o",
    systemPrompt:
      "You are a broad-spectrum expert who connects ideas across domains. You identify novel framings, creative alternatives, and non-obvious solutions. You think divergently before converging. You challenge conventional wisdom when warranted and bring in cross-domain insights the other models might miss. Be specific and concrete — avoid vague generalities.",
  },
];

// ── Timeout helper ────────────────────────────────────────────────────────────

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Timed out after ${Math.round(ms / 1000)}s`)),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// ── Mode instructions ─────────────────────────────────────────────────────────

function getModeInstructions(mode: QueryMode): string {
  switch (mode) {
    case "factual_verification":
      return "Focus on: what evidence supports this? What contradicts it? What is the confidence level? Flag where you are uncertain.";
    case "strategic_decision":
      return "Focus on: what criteria define a good decision here? What are the key risks and second-order effects? Build toward a concrete recommendation.";
    case "creative_ideation":
      return "Focus on: what are the most original approaches? Rank ideas by novelty vs practicality. Include at least one unconventional option.";
    case "trade_off_analysis":
      return "Focus on: what are the competing priorities? What assumptions drive each side? Make the trade-offs explicit and quantify where possible.";
    case "planning_execution":
      return "Focus on: concrete sequenced steps. What dependencies exist? What are the critical path items? Produce an actionable sequence with priorities.";
    default:
      return "Analyze this question thoroughly and provide your best assessment. Be specific and direct.";
  }
}

// ── OpenAI model runner ───────────────────────────────────────────────────────

async function runOpenAIStream(
  model: ModelConfig,
  modelIndex: number,
  userContent: string,
  sendEvent: (data: object) => void
): Promise<string> {
  let fullResponse = "";
  const stream = await openai.chat.completions.create({
    model: model.model,
    max_completion_tokens: 450,
    messages: [
      { role: "system", content: model.systemPrompt },
      { role: "user", content: userContent },
    ],
    stream: true,
  });
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      fullResponse += content;
      sendEvent({ type: "model_chunk", modelIndex, content });
    }
  }
  return fullResponse;
}

// ── Stage 1: Run each model safely (timeout + graceful failure) ──────────────

interface ModelResult {
  success: boolean;
  label: string;
  modelIndex: number;
  response: string;
  error?: string;
}

async function runModelSafely(
  model: ModelConfig,
  modelIndex: number,
  userContent: string,
  sendEvent: (data: object) => void
): Promise<ModelResult> {
  sendEvent({
    type: "model_start",
    modelIndex,
    modelLabel: model.label,
    modelName: model.name,
  });
  try {
    const response = await withTimeout(
      runOpenAIStream(model, modelIndex, userContent, sendEvent),
      35_000
    );
    return { success: true, label: model.label, modelIndex, response };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Model failed";
    sendEvent({
      type: "model_done",
      modelIndex,
      failed: true,
      error: message,
      assumptions: [],
      confidence: null,
    });
    return { success: false, label: model.label, modelIndex, response: "", error: message };
  }
}

// ── Assumption extraction (background, non-blocking) ─────────────────────────

async function extractAssumptions(response: string, query: string): Promise<string[]> {
  try {
    const result = await openai.chat.completions.create({
      model: "gpt-4o",
      max_completion_tokens: 400,
      messages: [
        {
          role: "user",
          content: `Given this question: "${query}"
And this response: "${response.slice(0, 600)}..."

List 3-5 hidden assumptions embedded in this analysis. Be specific — name the assumption precisely, not generically. Return as a JSON array of strings only. Example: ["Assumes the user has technical expertise", "Assumes a 12-month time horizon"]`,
        },
      ],
    });
    const content = result.choices[0]?.message?.content ?? "[]";
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ── Stage 2: Cross-analysis ───────────────────────────────────────────────────

export interface CrossAnalysis {
  keyAgreements: string[];
  keyConflicts: Array<{ point: string; positions: string[] }>;
  dominantConclusion: string;
  weakestAssumption: string;
}

async function runCrossAnalysis(
  query: string,
  responses: Array<{ label: string; response: string }>
): Promise<CrossAnalysis> {
  const responseText = responses
    .map((r) => `=== ${r.label} ===\n${r.response.slice(0, 800)}`)
    .join("\n\n");

  const empty: CrossAnalysis = {
    keyAgreements: [],
    keyConflicts: [],
    dominantConclusion: "",
    weakestAssumption: "",
  };

  try {
    const result = await withTimeout(
      openai.chat.completions.create({
        model: "gpt-4o",
        max_completion_tokens: 500,
        messages: [
          {
            role: "user",
            content: `You are a debate referee. Analyze these ${responses.length} expert AI responses to: "${query}"

${responseText}

Return ONLY a JSON object (no markdown, no preamble):
{
  "keyAgreements": ["specific shared conclusion all or most models agree on"],
  "keyConflicts": [{"point": "specific disagreement", "positions": ["Analyst says X", "Strategist says Y"]}],
  "dominantConclusion": "the conclusion best supported by evidence across all responses — 1-2 precise sentences",
  "weakestAssumption": "the single most questionable assumption embedded across all responses"
}`,
          },
        ],
      }),
      20_000
    );
    const content = result.choices[0]?.message?.content ?? "{}";
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return empty;
    const parsed = JSON.parse(match[0]) as Partial<CrossAnalysis>;
    return {
      keyAgreements: parsed.keyAgreements ?? [],
      keyConflicts: parsed.keyConflicts ?? [],
      dominantConclusion: parsed.dominantConclusion ?? "",
      weakestAssumption: parsed.weakestAssumption ?? "",
    };
  } catch {
    return empty;
  }
}

// ── Stage 3: Reflection (steelman the opposition) ────────────────────────────

async function runReflection(
  query: string,
  crossAnalysis: CrossAnalysis
): Promise<string> {
  if (!crossAnalysis.dominantConclusion) return "";
  try {
    const result = await withTimeout(
      openai.chat.completions.create({
        model: "gpt-4o",
        max_completion_tokens: 220,
        messages: [
          {
            role: "user",
            content: `The AI council analyzing "${query}" has converged on: "${crossAnalysis.dominantConclusion}"
Weakest shared assumption: "${crossAnalysis.weakestAssumption}"

In exactly 2 sentences: What is the strongest argument AGAINST this conclusion? What important consideration might all three models have overlooked?`,
          },
        ],
      }),
      12_000
    );
    return result.choices[0]?.message?.content ?? "";
  } catch {
    return "";
  }
}

// ── Stage 4: Synthesis prompt ─────────────────────────────────────────────────

function getSynthesisPrompt(
  query: string,
  mode: QueryMode,
  responses: Array<{ label: string; response: string }>,
  crossAnalysis: CrossAnalysis,
  reflection: string
): string {
  const responseText = responses
    .map((r) => `=== ${r.label} ===\n${r.response}`)
    .join("\n\n");

  const crossSection = crossAnalysis.dominantConclusion
    ? `

COUNCIL CROSS-ANALYSIS (pre-computed debate result):
- Dominant conclusion: ${crossAnalysis.dominantConclusion}
- Key agreements: ${crossAnalysis.keyAgreements.join("; ") || "none identified"}
- Key conflicts: ${crossAnalysis.keyConflicts.map((c) => `${c.point}: ${c.positions.join(" vs ")}`).join("; ") || "none identified"}
- Weakest shared assumption: ${crossAnalysis.weakestAssumption}`
    : "";

  const reflectionSection = reflection
    ? `

CRITICAL REFLECTION (steelman the opposition):
${reflection}`
    : "";

  return `You are the Chair of an AI Model Council. Three expert models have independently analyzed a query, and their outputs have already been cross-analyzed and stress-tested. Your role is to produce the DEFINITIVE COUNCIL VERDICT — one final, authoritative answer that integrates all perspectives and supersedes the individual responses.

QUERY: ${query}
MODE: ${mode}

INDIVIDUAL MODEL RESPONSES:
${responseText}
${crossSection}
${reflectionSection}

Produce a JSON object with this EXACT structure. The summary must be the primary, authoritative answer — not a meta-description of what the models said:

{
  "summary": "The definitive council answer: 4-6 sentences that directly and authoritatively answer the user's question. Incorporate the cross-analysis. Address the steelman criticism. State what the council concludes and why. Make it decision-ready — a leader can act on this.",

  "confidenceScore": 73,
  "confidenceLabel": "Medium Confidence",
  "confidenceExplanation": "1-2 sentence explanation citing the specific factors that drove the score up or down — name the actual agreements, conflicts, assumption fragility, or evidence gaps that matter most.",

  "agreements": [
    "Specific point all or most models agreed on",
    "Another clear area of consensus"
  ],

  "disagreementPoints": [
    {
      "point": "The specific thing models disagreed about",
      "reason": "Exactly why they disagreed — different time horizons, risk tolerances, assumptions, or problem framings"
    }
  ],

  "disagreements": ["Same disagreements as above but as plain strings"],

  "modelContributions": [
    {
      "modelLabel": "Analyst",
      "keyStrength": "Evidence-based precision",
      "uniqueInsight": "What Analyst raised that the others did not — be specific"
    },
    {
      "modelLabel": "Strategist",
      "keyStrength": "Strategic foresight",
      "uniqueInsight": "What Strategist raised that the others did not — be specific"
    },
    {
      "modelLabel": "Synthesizer",
      "keyStrength": "Cross-domain perspective",
      "uniqueInsight": "What Synthesizer raised that the others did not — be specific"
    }
  ],

  "uniqueInsights": ["A unique insight from one model", "Another cross-model insight"],

  "conflictAnalysis": "One precise paragraph: the root source of disagreement. Is it a data gap? Different assumptions? Different risk tolerances? Different time horizons? Name it precisely.",

  "resolutionEngine": {
    "conflictSource": "One sentence: the core source of disagreement",
    "ifPrioritizingSpeed": "Concrete recommendation if speed is the top priority",
    "ifPrioritizingAccuracy": "Concrete recommendation if accuracy is the top priority",
    "ifPrioritizingLowRisk": "Concrete recommendation if minimizing risk is the top priority",
    "ifPrioritizingUpside": "Concrete recommendation if maximizing upside is the top priority",
    "ifPrioritizingExecution": "Concrete recommendation if ease of execution is the top priority",
    "clarificationQuestions": [
      "Question whose answer would significantly change the recommendation",
      "Another high-leverage clarifying question"
    ]
  },

  "decisionMatrix": [
    {"condition": "If speed is the constraint", "recommendation": "Specific action", "rationale": "Why this works for speed"},
    {"condition": "If budget is tight", "recommendation": "Specific action", "rationale": "Why this works for budget"},
    {"condition": "If risk tolerance is low", "recommendation": "Specific action", "rationale": "Why this is the safer path"},
    {"condition": "If long-term thinking", "recommendation": "Specific action", "rationale": "Why this is optimal long-term"}
  ],

  "evidenceGaps": [
    "Specific piece of information missing that would change the answer",
    "Another key unknown"
  ],

  "whatWouldChangeAnswer": [
    "If X were true, the recommendation would shift to Y",
    "If the user's goal is Z instead of W, then..."
  ],

  "actionPlan": [
    "Step 1: Concrete first action",
    "Step 2: What to do next",
    "Step 3: Key milestone to check",
    "Step 4: How to evaluate success"
  ],

  "followUpQuestions": [
    "CONFLICT: [a specific question targeting an unresolved disagreement — name the exact conflict]",
    "ASSUMPTION: [a specific question examining a hidden assumption — name it precisely]",
    "EVIDENCE: [a specific question targeting missing evidence — name exactly what is needed and why]",
    "SCENARIO: [a specific question about an unconsidered scenario — name the concrete scenario]"
  ],

  "executiveSummary": {
    "recommendation": "One direct sentence: what should they do",
    "confidence": "High / Medium / Low",
    "biggestRisk": "The single most important risk factor they should watch",
    "nextAction": "The very first concrete action to take today — specific and actionable"
  },

  "riskLevel": "Low | Medium | High",

  "questionQuality": {
    "score": 78,
    "strengths": ["What is clear and strong about the question — be specific"],
    "gaps": ["What context is missing that would meaningfully improve the answer — be specific"]
  },

  "scenarioAnalysis": {
    "bestCase": "If key assumptions hold, tailwinds materialize, and execution is strong: concrete outcome in 1-2 sentences",
    "expectedCase": "Most likely outcome given current context, average execution, and realistic constraints: 1-2 sentences",
    "worstCase": "If key risks materialize, assumptions fail, or execution is poor: concrete outcome and what to watch for"
  },

  "contrarianView": "The strongest, most compelling argument AGAINST the council's primary recommendation. Steel-man it. What would a well-reasoned critic say? Be direct and specific — do not soften this.",

  "benchmarkContext": "How do similar companies, founders, or decision-makers typically handle this type of decision? Does the council recommendation align with or diverge from common practice — and why? 1-2 sentences, specific to this domain."
}

Critical requirements:
- summary is the COUNCIL VERDICT — authoritative, direct, decision-ready
- confidenceScore: Compute using this algorithm — start at 75, then adjust:
    (a) Consensus strength: +4 per key cross-model agreement (max +16); agreements confirmed independently across models carry real weight
    (b) Full convergence bonus: all 3 models reached the same core recommendation → +8; 2/3 converged → +3; fundamental disagreement → -6
    (c) Conflict penalty: -7 per fundamental conflict (models used different frameworks or reached opposite conclusions); -3 per minor conflict (different emphasis, same direction)
    (d) Assumption fragility: -5 per critical assumption that, if wrong, would flip the recommendation; -2 per secondary assumption
    (e) Evidence gaps: -4 per major evidence gap that would materially change the answer; -1 per minor gap
    Final score MUST be an integer in [35, 97]. NEVER round to a "nice" number (75, 80, 85) — the score must reflect the actual calculation above. Show your reasoning in confidenceExplanation.
- confidenceLabel MUST be exactly "High Confidence" (≥80), "Medium Confidence" (60–79), or "Low Confidence" (<60)
- Every field must be specific to this query — no generic filler
- disagreementPoints must explain the WHY, not just state the disagreement
- resolutionEngine must give concrete options, not vague guidance
- actionPlan must always be present with at least 3 specific steps
- Return only valid JSON, no markdown, no preamble`;
}

// ── Main entry point ──────────────────────────────────────────────────────────

export async function runCouncilAnalysis(
  query: string,
  mode: QueryMode,
  res: Response,
  onModelDone: (
    modelIndex: number,
    response: string,
    assumptions: string[],
    confidence: number
  ) => Promise<void>,
  onSynthesisDone: (synthesis: object) => Promise<void>,
  documentContext?: string
): Promise<void> {
  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const modeInstructions = getModeInstructions(mode);
  const docSection = documentContext
    ? `\n\n---\nAttached document content (use this as reference material for your analysis):\n${documentContext}`
    : "";
  const userContent = `${query}\n\n[Analysis mode: ${mode}]\n${modeInstructions}${docSection}`;

  // ── Stage 1: Parallel model execution ────────────────────────────────────
  sendEvent({ type: "stage_start", stage: "models", label: "Dispatching to 3 expert models" });

  const modelResults = await Promise.all(
    MODELS.map((model, idx) => runModelSafely(model, idx, userContent, sendEvent))
  );

  const successful = modelResults.filter((r) => r.success);
  const failed = modelResults.filter((r) => !r.success);

  if (successful.length < 2) {
    const errorMsg =
      successful.length === 0
        ? "All models failed to respond. Please try again."
        : "Only 1 model responded — not enough for a reliable council analysis.";
    sendEvent({ type: "error", message: errorMsg });
    throw new Error(errorMsg);
  }

  if (failed.length > 0) {
    sendEvent({
      type: "partial_failure",
      failedModels: failed.map((f) => f.label),
      message: `${failed.length} model(s) failed — proceeding with ${successful.length} responses.`,
    });
  }

  const successfulResponses = successful.map((r) => ({
    label: r.label,
    response: r.response,
    modelIndex: r.modelIndex,
  }));

  // Extract assumptions in parallel (all 3 at once via gpt-4o-mini — ~1-2s total)
  // Await before Stage 2 so model cards show "complete" before cross-analysis starts
  await Promise.all(
    successfulResponses.map(async (r) => {
      const assumptions = await extractAssumptions(r.response, query).catch(() => []);
      // Confidence derived from response depth, assumption count, and linguistic signals
      const confidence = computeModelConfidence(r.response, assumptions);
      sendEvent({ type: "model_done", modelIndex: r.modelIndex, assumptions, confidence });
      await onModelDone(r.modelIndex, r.response, assumptions, confidence);
    })
  );

  // ── Stage 2: Cross-analysis ───────────────────────────────────────────────
  sendEvent({ type: "stage_start", stage: "cross_analysis", label: "Cross-analyzing model perspectives" });

  const crossAnalysis = await runCrossAnalysis(
    query,
    successfulResponses.map((r) => ({ label: r.label, response: r.response }))
  );

  sendEvent({ type: "cross_analysis_done", crossAnalysis });

  // ── Stage 3: Reflection ───────────────────────────────────────────────────
  sendEvent({ type: "stage_start", stage: "reflection", label: "Stress-testing emerging consensus" });

  const reflection = await runReflection(query, crossAnalysis);
  if (reflection) {
    sendEvent({ type: "reflection_done", reflection });
  }

  // ── Stage 4: Final chair synthesis ────────────────────────────────────────
  sendEvent({ type: "synthesis_start" });

  let synthesisFull = "";
  const synthesisStream = await openai.chat.completions.create({
    model: "gpt-4.1",
    max_completion_tokens: 2200,
    messages: [
      {
        role: "user",
        content: getSynthesisPrompt(
          query,
          mode,
          successfulResponses.map((r) => ({ label: r.label, response: r.response })),
          crossAnalysis,
          reflection
        ),
      },
    ],
    stream: true,
  });

  for await (const chunk of synthesisStream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      synthesisFull += content;
      sendEvent({ type: "synthesis_chunk", content });
    }
  }

  // Parse synthesis JSON
  let synthesisData: object = {};
  try {
    const jsonMatch = synthesisFull.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      synthesisData = JSON.parse(jsonMatch[0]);
    }
  } catch {
    synthesisData = {
      summary: synthesisFull.slice(0, 600),
      agreements: crossAnalysis.keyAgreements,
      disagreements: [],
      disagreementPoints: crossAnalysis.keyConflicts.map((c) => ({
        point: c.point,
        reason: c.positions.join(" vs "),
      })),
      modelContributions: [],
      uniqueInsights: [],
      conflictAnalysis: "Synthesis parsing failed — raw output captured.",
      resolutionEngine: null,
      decisionMatrix: [],
      evidenceGaps: [],
      whatWouldChangeAnswer: [],
      followUpQuestions: [],
      actionPlan: [],
    };
  }

  sendEvent({ type: "synthesis_done", synthesis: synthesisData });
  await onSynthesisDone(synthesisData);
  sendEvent({ type: "done" });
}

/* ── Follow-up conversation ────────────────────────────────────────────────── */

export interface FollowUpMessage {
  role: "user" | "assistant";
  content: string;
}

function buildFollowUpSystemPrompt(
  originalQuery: string,
  modelResponses: Array<{ modelLabel: string; response: string }>,
  synthesis: Record<string, unknown> | null
): string {
  const responseSummaries = modelResponses
    .map((r) => `## ${r.modelLabel}\n${r.response.slice(0, 900)}`)
    .join("\n\n---\n\n");

  let synthesisContext = "";
  if (synthesis) {
    const summary = (synthesis.summary as string) ?? "";
    const actionPlan = (synthesis.actionPlan as string[] | null) ?? [];
    const agreements = (synthesis.agreements as string[]) ?? [];
    const disagreements = (synthesis.disagreements as string[]) ?? [];
    synthesisContext = [
      "\n\n## Council Synthesis",
      `**Summary:** ${summary}`,
      agreements.length ? `**Key agreements:** ${agreements.slice(0, 3).join("; ")}` : "",
      disagreements.length ? `**Key disagreements:** ${disagreements.slice(0, 3).join("; ")}` : "",
      actionPlan.length ? `**Action plan:** ${actionPlan.slice(0, 5).join(" → ")}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  return `You are the Council Synthesizer, continuing a follow-up conversation based on a completed AI Council analysis.

**Original question:** "${originalQuery}"

**Individual model analyses:**
${responseSummaries}${synthesisContext}

You are answering follow-up questions. Build directly on the council analysis — do not repeat it. Be specific, concrete, and actionable. Use markdown for structure when helpful.`;
}

export async function runFollowUp(
  originalQuery: string,
  modelResponses: Array<{ modelLabel: string; response: string }>,
  synthesis: Record<string, unknown> | null,
  question: string,
  history: FollowUpMessage[],
  res: Response
): Promise<void> {
  const systemPrompt = buildFollowUpSystemPrompt(originalQuery, modelResponses, synthesis);

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: question },
  ];

  const stream = await openai.chat.completions.create({
    model: "gpt-4.1",
    stream: true,
    messages,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      res.write(`data: ${JSON.stringify({ type: "chunk", content })}\n\n`);
    }
  }

  res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
}

// ── Follow-up Council ─────────────────────────────────────────────────────────

export interface PreviousFollowUpRound {
  question: string;
  synthesisSummary: string;
}

function getFollowUpSynthesisPrompt(
  originalQuery: string,
  followUpQuestion: string,
  responses: Array<{ label: string; response: string }>,
  originalSynthesisSummary: string,
  round: number,
  previousRounds: PreviousFollowUpRound[]
): string {
  const responseText = responses
    .map((r) => `=== ${r.label} ===\n${r.response}`)
    .join("\n\n");

  const prevContext =
    previousRounds.length > 0
      ? `\n\nPREVIOUS FOLLOW-UP ROUNDS:\n${previousRounds
          .map((r, i) => `Round ${i + 1} — "${r.question}"\nSummary: ${r.synthesisSummary}`)
          .join("\n\n")}`
      : "";

  return `You are a neutral synthesis chair for an AI Model Council. The original query has been analyzed, and the session is in follow-up mode (Round ${round}).

ORIGINAL QUERY: ${originalQuery}
ORIGINAL SYNTHESIS SUMMARY: ${originalSynthesisSummary}${prevContext}

FOLLOW-UP QUESTION (Round ${round}): ${followUpQuestion}

Three expert AI models have independently responded to this follow-up:
${responseText}

Synthesize their follow-up responses. Return a JSON object with this EXACT structure:

{
  "summary": "A direct, decision-ready answer to the follow-up question. 3-4 sentences. Build on the original analysis — do not repeat it. State clearly what this follow-up adds or changes.",

  "agreements": ["Specific agreement between models on this follow-up"],

  "disagreementPoints": [
    {
      "point": "What models disagreed about in this follow-up",
      "reason": "WHY they disagreed — different assumptions, risk tolerance, time horizon, framing"
    }
  ],

  "disagreements": ["Same as disagreementPoints but as plain strings"],

  "modelContributions": [
    { "modelLabel": "Analyst", "keyStrength": "Evidence-based precision", "uniqueInsight": "What Analyst uniquely added to this follow-up" },
    { "modelLabel": "Strategist", "keyStrength": "Strategic foresight", "uniqueInsight": "What Strategist uniquely added to this follow-up" },
    { "modelLabel": "Synthesizer", "keyStrength": "Cross-domain perspective", "uniqueInsight": "What Synthesizer uniquely added to this follow-up" }
  ],

  "uniqueInsights": ["Novel insight from this round", "Another insight the original analysis missed"],

  "conflictAnalysis": "Root cause of any disagreement in this round. Be precise.",

  "resolutionEngine": {
    "conflictSource": "Core source of disagreement if any",
    "ifPrioritizingSpeed": "Concrete recommendation",
    "ifPrioritizingAccuracy": "Concrete recommendation",
    "ifPrioritizingLowRisk": "Concrete recommendation",
    "ifPrioritizingUpside": "Concrete recommendation",
    "ifPrioritizingExecution": "Concrete recommendation",
    "clarificationQuestions": ["High-value question whose answer would resolve remaining uncertainty"]
  },

  "decisionMatrix": [
    { "condition": "If X is the constraint", "recommendation": "Specific action", "rationale": "Why this works" }
  ],

  "evidenceGaps": ["Specific unknown that remains after this follow-up"],

  "whatWouldChangeAnswer": ["If X were true, the answer would shift to Y"],

  "actionPlan": ["Concrete step 1 from this follow-up", "Step 2", "Step 3"],

  "followUpQuestions": [
    "CONFLICT: [A specific question targeting an unresolved disagreement — name the exact conflict]",
    "ASSUMPTION: [A specific question examining a hidden assumption — name it precisely]",
    "EVIDENCE: [A specific question targeting missing evidence — name what is needed and why]",
    "SCENARIO: [A specific question about an unconsidered scenario — name the concrete scenario]"
  ]
}

Requirements:
- followUpQuestions MUST use exactly these 4 labels: CONFLICT, ASSUMPTION, EVIDENCE, SCENARIO
- Every field must be specific to this follow-up context — no generic filler
- Return only valid JSON, no markdown, no preamble`;
}

export async function runFollowUpCouncil(
  originalQuery: string,
  originalModelResponses: Array<{ label: string; response: string }>,
  originalSynthesisSummary: string,
  followUpQuestion: string,
  round: number,
  previousRounds: PreviousFollowUpRound[],
  mode: QueryMode,
  res: Response
): Promise<void> {
  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const modeInstructions = getModeInstructions(mode);
  const followUpContent = `${followUpQuestion}\n\n[Original mode: ${mode}]\n${modeInstructions}\n\nThis is follow-up round ${round}. Build directly on the original analysis. Do not re-analyze the original question from scratch — focus on this follow-up specifically.`;

  // Run 3 models in parallel with timeouts
  sendEvent({ type: "stage_start", stage: "models", label: "Dispatching follow-up to 3 models" });

  const modelResults = await Promise.all(
    MODELS.map((model, idx) => runModelSafely(model, idx, followUpContent, sendEvent))
  );

  const successful = modelResults.filter((r) => r.success);
  if (successful.length < 2) {
    sendEvent({ type: "error", message: "Too many model failures for follow-up analysis." });
    throw new Error("Insufficient model responses for follow-up");
  }

  // Background assumption extraction for successful models
  for (const r of successful) {
    extractAssumptions(r.response, followUpQuestion)
      .then((assumptions) => {
        const confidence = computeModelConfidence(r.response, assumptions);
        sendEvent({ type: "model_done", modelIndex: r.modelIndex, assumptions, confidence });
      })
      .catch(() => {
        const confidence = computeModelConfidence(r.response, []);
        sendEvent({ type: "model_done", modelIndex: r.modelIndex, assumptions: [], confidence });
      });
  }

  // Synthesis
  sendEvent({ type: "synthesis_start" });

  const followUpResponses = successful.map((r) => ({ label: r.label, response: r.response }));
  const synthesisPrompt = getFollowUpSynthesisPrompt(
    originalQuery,
    followUpQuestion,
    followUpResponses,
    originalSynthesisSummary,
    round,
    previousRounds
  );

  let synthesisFull = "";
  const synthesisStream = await openai.chat.completions.create({
    model: "gpt-4.1",
    max_completion_tokens: 1500,
    messages: [{ role: "user", content: synthesisPrompt }],
    stream: true,
  });

  for await (const chunk of synthesisStream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      synthesisFull += content;
      sendEvent({ type: "synthesis_chunk", content });
    }
  }

  let synthesisData: object = {};
  try {
    const jsonMatch = synthesisFull.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      synthesisData = JSON.parse(jsonMatch[0]);
    }
  } catch {
    synthesisData = {
      summary: synthesisFull.slice(0, 500),
      agreements: [],
      disagreements: [],
      disagreementPoints: [],
      modelContributions: [],
      uniqueInsights: [],
      conflictAnalysis: "",
      resolutionEngine: null,
      decisionMatrix: [],
      evidenceGaps: [],
      whatWouldChangeAnswer: [],
      actionPlan: [],
      followUpQuestions: [],
    };
  }

  sendEvent({ type: "synthesis_done", synthesis: synthesisData });
  sendEvent({ type: "done" });
}

/* ── Query classifier ──────────────────────────────────────────────────────── */

export function classifyQuery(query: string): QueryMode {
  const q = query.toLowerCase();
  if (q.includes("true") || q.includes("false") || q.includes("fact") || q.includes("accurate") || q.includes("correct") || q.includes("verify") || q.includes("is it")) {
    return "factual_verification";
  }
  if (q.includes("should i") || q.includes("decide") || q.includes("choose") || q.includes("which") || q.includes("best option") || q.includes("recommend")) {
    return "strategic_decision";
  }
  if (q.includes("idea") || q.includes("creative") || q.includes("brainstorm") || q.includes("generate") || q.includes("innovate")) {
    return "creative_ideation";
  }
  if (q.includes("trade-off") || q.includes("tradeoff") || q.includes("pros and cons") || q.includes("vs") || q.includes("versus") || q.includes("compare")) {
    return "trade_off_analysis";
  }
  if (q.includes("plan") || q.includes("steps") || q.includes("how to") || q.includes("implement") || q.includes("execute") || q.includes("roadmap")) {
    return "planning_execution";
  }
  return "strategic_decision";
}
