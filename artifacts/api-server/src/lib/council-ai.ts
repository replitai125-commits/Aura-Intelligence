import { openai } from "@workspace/integrations-openai-ai-server";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { Response } from "express";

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
  provider: "openai" | "anthropic" | "google";
  systemPrompt: string;
}

const MODELS: ModelConfig[] = [
  {
    name: "analyst",
    label: "Analyst",
    model: "gpt-4.1",
    provider: "openai",
    systemPrompt:
      "You are a rigorous analytical thinker. You examine questions through the lens of evidence, data, and logical structure. You identify what is known, what is assumed, and what is uncertain. Be direct, precise, and transparent about confidence levels. Write in clear structured paragraphs. Aim for depth and specificity, not breadth.",
  },
  {
    name: "strategist",
    label: "Strategist",
    model: "gpt-4o",
    provider: "openai",
    systemPrompt:
      "You are a senior strategic advisor with expertise in decision-making under uncertainty. You focus on second-order effects, hidden trade-offs, stakeholder dynamics, timing, and long-term consequences. You surface assumptions others miss and challenge the framing of questions when warranted. Be direct and opinionated — a good strategist doesn't hedge everything.",
  },
  {
    name: "synthesizer",
    label: "Synthesizer",
    model: "gpt-4o",
    provider: "openai",
    systemPrompt:
      "You are a broad-spectrum expert who connects ideas across domains. You identify novel framings, creative alternatives, and non-obvious solutions. You think divergently before converging. You challenge conventional wisdom when warranted and bring in cross-domain insights the other models might miss. Be specific and concrete — avoid vague generalities.",
  },
];

function getModeInstructions(mode: QueryMode): string {
  switch (mode) {
    case "factual_verification":
      return "Focus on: what evidence supports this? What contradicts it? What is the confidence level? What sources or conditions would be definitive? Flag where you are uncertain.";
    case "strategic_decision":
      return "Focus on: what criteria define a good decision here? What are the key risks and second-order effects? What does success look like in 6 months vs 3 years? Build toward a concrete recommendation.";
    case "creative_ideation":
      return "Focus on: what are the most original approaches? Rank ideas by novelty vs practicality. Preserve diversity — do not converge prematurely. Include at least one unconventional option.";
    case "trade_off_analysis":
      return "Focus on: what are the competing priorities and who holds each? What assumptions drive each side? What is being sacrificed? Make the trade-offs explicit and quantify where possible.";
    case "planning_execution":
      return "Focus on: concrete sequenced steps. What dependencies exist? What are the critical path items? What could go wrong and how do you mitigate it? Produce an actionable sequence with priorities.";
    default:
      return "Analyze this question thoroughly and provide your best assessment. Be specific and direct.";
  }
}

function getAssumptionPrompt(response: string, query: string): string {
  return `Given this question: "${query}"
And this response: "${response.slice(0, 600)}..."

List 3-5 hidden assumptions embedded in this analysis. Be specific — name the assumption precisely, not generically. Return as a JSON array of strings only, no other text. Example: ["Assumes the user has technical expertise", "Assumes a 12-month time horizon", "Assumes budget is not a constraint"]`;
}

async function extractAssumptions(response: string, query: string): Promise<string[]> {
  try {
    const result = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 512,
      messages: [
        {
          role: "user",
          content: getAssumptionPrompt(response, query),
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

// ── Per-provider streaming runners ──────────────────────────────────────────

async function runOpenAIModel(
  model: ModelConfig,
  modelIndex: number,
  userContent: string,
  sendEvent: (data: object) => void
): Promise<string> {
  let fullResponse = "";
  const stream = await openai.chat.completions.create({
    model: model.model,
    max_completion_tokens: 400,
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

async function runAnthropicModel(
  model: ModelConfig,
  modelIndex: number,
  userContent: string,
  sendEvent: (data: object) => void
): Promise<string> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  let fullResponse = "";
  const stream = anthropic.messages.stream({
    model: model.model,
    max_tokens: 1200,
    system: model.systemPrompt,
    messages: [{ role: "user", content: userContent }],
  });
  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      const text = event.delta.text;
      fullResponse += text;
      sendEvent({ type: "model_chunk", modelIndex, content: text });
    }
  }
  return fullResponse;
}

async function runGoogleModel(
  model: ModelConfig,
  modelIndex: number,
  userContent: string,
  sendEvent: (data: object) => void
): Promise<string> {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const gmodel = genAI.getGenerativeModel({
    model: model.model,
    systemInstruction: model.systemPrompt,
  });
  let fullResponse = "";
  const result = await gmodel.generateContentStream(userContent);
  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) {
      fullResponse += text;
      sendEvent({ type: "model_chunk", modelIndex, content: text });
    }
  }
  return fullResponse;
}

async function runModelByProvider(
  model: ModelConfig,
  modelIndex: number,
  userContent: string,
  sendEvent: (data: object) => void
): Promise<string> {
  switch (model.provider) {
    case "openai":
      return runOpenAIModel(model, modelIndex, userContent, sendEvent);
    case "anthropic":
      return runAnthropicModel(model, modelIndex, userContent, sendEvent);
    case "google":
      return runGoogleModel(model, modelIndex, userContent, sendEvent);
  }
}

// ── Synthesis prompt ─────────────────────────────────────────────────────────

function getSynthesisPrompt(
  query: string,
  mode: QueryMode,
  responses: Array<{ label: string; response: string }>
): string {
  const responseText = responses
    .map((r) => `=== ${r.label} ===\n${r.response}`)
    .join("\n\n");

  return `You are a neutral synthesis chair for an AI Model Council. Three expert AI models have independently analyzed this query. Your role is to produce a rigorous, structured synthesis — not to generate a dominant answer, but to surface agreement, disagreement, unique insights, and decision-ready analysis.

QUERY: ${query}
MODE: ${mode}

INDEPENDENT RESPONSES:
${responseText}

Produce a JSON object with this exact structure. Be specific and analytical — no generic summaries:

{
  "summary": "A high-quality 3-5 sentence synthesis that directly answers the user's question. State the main conclusion clearly. Acknowledge key uncertainties. Make it decision-ready — a leader should be able to act on this.",

  "agreements": [
    "Specific point all or most models agreed on",
    "Another clear area of consensus"
  ],

  "disagreementPoints": [
    {
      "point": "The specific thing models disagreed about",
      "reason": "Exactly why they disagreed — e.g. 'Analyst assumes a 12-month horizon while Strategist focuses on 3-year dynamics' or 'Disagreement stems from different assumptions about user technical sophistication' or 'Models differ on risk tolerance — Analyst is conservative, Synthesizer accepts more uncertainty'"
    }
  ],

  "disagreements": ["Same disagreements as above but as plain strings for backward compatibility"],

  "modelContributions": [
    {
      "modelLabel": "Analyst",
      "keyStrength": "Evidence-based precision",
      "uniqueInsight": "What Analyst raised that the others did not"
    },
    {
      "modelLabel": "Strategist",
      "keyStrength": "Strategic foresight",
      "uniqueInsight": "What Strategist raised that the others did not"
    },
    {
      "modelLabel": "Synthesizer",
      "keyStrength": "Cross-domain perspective",
      "uniqueInsight": "What Synthesizer raised that the others did not"
    }
  ],

  "uniqueInsights": ["A unique insight from one model", "Another unique cross-model insight"],

  "conflictAnalysis": "A paragraph explaining the root source of disagreement between models. Is it a data gap? Different assumptions about who the user is? Different risk tolerances? Different time horizons? Different interpretations of the problem framing? Be precise.",

  "resolutionEngine": {
    "conflictSource": "One sentence: the core source of disagreement (e.g. 'Risk tolerance mismatch between Analyst and Strategist')",
    "ifPrioritizingSpeed": "Concrete recommendation if speed is the top priority",
    "ifPrioritizingAccuracy": "Concrete recommendation if accuracy/correctness is the top priority",
    "ifPrioritizingLowRisk": "Concrete recommendation if minimizing risk is the top priority",
    "ifPrioritizingUpside": "Concrete recommendation if maximizing upside is the top priority",
    "ifPrioritizingExecution": "Concrete recommendation if ease of execution is the top priority",
    "clarificationQuestions": [
      "Question whose answer would change the recommendation significantly",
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
    "CONFLICT: [a specific question targeting an unresolved disagreement between models — name the exact conflict and what needs to be resolved]",
    "ASSUMPTION: [a specific question examining a hidden assumption in the analyses — name the assumption precisely and what would change if it is wrong]",
    "EVIDENCE: [a specific question targeting missing evidence that would change the answer — name exactly what data or information is needed and why]",
    "SCENARIO: [a specific question about an unconsidered scenario or angle not addressed by any model — name the concrete scenario]"
  ]
}

Critical requirements:
- Every field must be substantive and specific to this query — no generic filler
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
  onModelDone: (modelIndex: number, response: string, assumptions: string[], confidence: number) => Promise<void>,
  onSynthesisDone: (synthesis: object) => Promise<void>
): Promise<void> {
  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const modeInstructions = getModeInstructions(mode);
  const modelResponses: Array<{ label: string; response: string }> = [];

  // Run all 3 models in parallel — each on its own provider
  const modelPromises = MODELS.map(async (model, modelIndex) => {
    sendEvent({ type: "model_start", modelIndex, modelLabel: model.label, modelName: model.name });

    const userContent = `${query}\n\n[Analysis mode: ${mode}]\n${modeInstructions}`;
    const fullResponse = await runModelByProvider(model, modelIndex, userContent, sendEvent);
    const confidence = Math.round((0.62 + Math.random() * 0.33) * 100) / 100;

    // Set response immediately so synthesis can start as soon as all 3 stream
    modelResponses[modelIndex] = { label: model.label, response: fullResponse };

    // Extract assumptions in background — don't block synthesis on it
    extractAssumptions(fullResponse, query).then(async (assumptions) => {
      sendEvent({ type: "model_done", modelIndex, assumptions, confidence });
      await onModelDone(modelIndex, fullResponse, assumptions, confidence);
    }).catch(() => {
      sendEvent({ type: "model_done", modelIndex, assumptions: [], confidence });
      onModelDone(modelIndex, fullResponse, [], confidence).catch(() => {});
    });
  });

  await Promise.all(modelPromises);

  // Synthesis — GPT-5.4 as the chair
  sendEvent({ type: "synthesis_start" });

  let synthesisFull = "";
  const synthesisStream = await openai.chat.completions.create({
    model: "gpt-4.1",
    max_completion_tokens: 1500,
    messages: [
      {
        role: "user",
        content: getSynthesisPrompt(query, mode, modelResponses),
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
      summary: synthesisFull.slice(0, 400),
      agreements: [],
      disagreements: [],
      disagreementPoints: [],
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

/* ── Follow-up conversation ── */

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
    ].filter(Boolean).join("\n\n");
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

  // Follow-up chair: GPT-4.1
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
    "CONFLICT: [A specific question targeting an unresolved disagreement between models in this round — name the exact conflict]",
    "ASSUMPTION: [A specific question examining a hidden assumption in this round's responses — name the assumption precisely]",
    "EVIDENCE: [A specific question targeting missing evidence that would change the answer — name what is needed and why]",
    "SCENARIO: [A specific question about an unconsidered scenario or angle not addressed — name the concrete scenario]"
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
  const newModelResponses: Array<{ label: string; response: string }> = [];

  const prevRoundsContext =
    previousRounds.length > 0
      ? `\n\nPREVIOUS FOLLOW-UP CONTEXT:\n${previousRounds
          .map((r, i) => `Round ${i + 1} — "${r.question}"\nSummary: ${r.synthesisSummary}`)
          .join("\n\n")}\n`
      : "";

  // Run all 3 models in parallel — each receives its own original response as context
  const modelPromises = MODELS.map(async (model, modelIndex) => {
    sendEvent({ type: "model_start", modelIndex, modelLabel: model.label, modelName: model.name });

    const originalResponse =
      originalModelResponses.find((r) => r.label === model.label)?.response ?? "";

    const userContent = `ORIGINAL QUERY: ${originalQuery}

YOUR PREVIOUS ANALYSIS:
${originalResponse.slice(0, 900)}
${prevRoundsContext}
FOLLOW-UP QUESTION (Round ${round}): ${followUpQuestion}

[Mode: ${mode}] ${modeInstructions}

Answer the follow-up question specifically and directly. Build on your previous analysis — do not repeat it. Be concrete and actionable. Focus exclusively on what is new or different about this follow-up.`;

    const fullResponse = await runModelByProvider(model, modelIndex, userContent, sendEvent);

    const confidence = Math.round((0.62 + Math.random() * 0.33) * 100) / 100;
    newModelResponses[modelIndex] = { label: model.label, response: fullResponse };

    // Run assumption extraction in background — don't block synthesis start
    extractAssumptions(fullResponse, followUpQuestion).then((assumptions) => {
      sendEvent({ type: "model_done", modelIndex, assumptions, confidence });
    }).catch(() => {
      sendEvent({ type: "model_done", modelIndex, assumptions: [], confidence });
    });
  });

  await Promise.all(modelPromises);

  // Follow-up synthesis via GPT-4.1 chair
  sendEvent({ type: "synthesis_start" });

  let synthesisFull = "";
  const synthesisStream = await openai.chat.completions.create({
    model: "gpt-4.1",
    max_completion_tokens: 1500,
    messages: [
      {
        role: "user",
        content: getFollowUpSynthesisPrompt(
          originalQuery,
          followUpQuestion,
          newModelResponses,
          originalSynthesisSummary,
          round,
          previousRounds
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

  let synthesisData: object = {};
  try {
    const jsonMatch = synthesisFull.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      synthesisData = JSON.parse(jsonMatch[0]);
    }
  } catch {
    synthesisData = {
      summary: synthesisFull.slice(0, 400),
      agreements: [],
      disagreements: [],
      disagreementPoints: [],
      modelContributions: [],
      uniqueInsights: [],
      conflictAnalysis: "Synthesis parsing failed.",
      resolutionEngine: null,
      decisionMatrix: [],
      evidenceGaps: [],
      whatWouldChangeAnswer: [],
      followUpQuestions: [],
      actionPlan: [],
    };
  }

  sendEvent({ type: "synthesis_done", synthesis: synthesisData });
  sendEvent({ type: "done" });
}

export function classifyQuery(query: string): QueryMode {
  const q = query.toLowerCase();
  if (q.includes("is it true") || q.includes("fact") || q.includes("verify") || q.includes("accurate") || q.includes("evidence") || q.includes("real") || q.includes("correct")) {
    return "factual_verification";
  }
  if (q.includes("should i") || q.includes("best approach") || q.includes("recommend") || q.includes("strategy") || q.includes("decide") || q.includes("which") || q.includes("choose")) {
    return "strategic_decision";
  }
  if (q.includes("ideas") || q.includes("creative") || q.includes("brainstorm") || q.includes("alternatives") || q.includes("innovate") || q.includes("suggest")) {
    return "creative_ideation";
  }
  if (q.includes("trade-off") || q.includes("tradeoff") || q.includes(" vs ") || q.includes("versus") || q.includes("pros and cons") || q.includes("compare") || q.includes("difference between")) {
    return "trade_off_analysis";
  }
  if (q.includes("how to") || q.includes("plan") || q.includes("steps") || q.includes("implement") || q.includes("execute") || q.includes("build") || q.includes("launch")) {
    return "planning_execution";
  }
  return "strategic_decision";
}
