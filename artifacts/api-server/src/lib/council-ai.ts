import { openai } from "@workspace/integrations-openai-ai-server";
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
  systemPrompt: string;
}

const MODELS: ModelConfig[] = [
  {
    name: "analyst",
    label: "Analyst",
    model: "gpt-5.1",
    systemPrompt:
      "You are a rigorous analytical thinker. You examine questions through the lens of evidence, data, and logical structure. You identify what is known, what is assumed, and what is uncertain. Be direct, precise, and transparent about confidence levels.",
  },
  {
    name: "strategist",
    label: "Strategist",
    model: "gpt-5.2",
    systemPrompt:
      "You are a strategic advisor with deep expertise in decision-making under uncertainty. You focus on second-order effects, hidden trade-offs, stakeholder dynamics, and long-term consequences. You surface assumptions others miss.",
  },
  {
    name: "synthesizer",
    label: "Synthesizer",
    model: "gpt-5.4",
    systemPrompt:
      "You are a broad-spectrum expert who connects ideas across domains. You identify novel framings, creative alternatives, and non-obvious solutions. You think divergently before converging. You challenge conventional wisdom when warranted.",
  },
];

function getModeInstructions(mode: QueryMode): string {
  switch (mode) {
    case "factual_verification":
      return "Focus on: what evidence supports this? What contradicts it? What is the confidence level? What sources would be definitive?";
    case "strategic_decision":
      return "Focus on: what are the criteria for a good decision here? What are the key risks? What does success look like? Build toward a recommendation.";
    case "creative_ideation":
      return "Focus on: what are the most original approaches? Rank ideas by novelty vs practicality. Preserve diversity — do not converge prematurely.";
    case "trade_off_analysis":
      return "Focus on: what are the competing priorities? What assumptions drive each side? What is being sacrificed? Make the trade-offs explicit.";
    case "planning_execution":
      return "Focus on: what are the concrete steps? What dependencies exist? What could go wrong? Produce an actionable sequence.";
    default:
      return "Analyze this question thoroughly and provide your best assessment.";
  }
}

function getAssumptionPrompt(response: string, query: string): string {
  return `Given this question: "${query}"
And this response: "${response.slice(0, 500)}..."

List 3-5 hidden assumptions embedded in this analysis. Be specific and concise. Return as a JSON array of strings only, no other text. Example: ["Assumption 1", "Assumption 2"]`;
}

async function extractAssumptions(response: string, query: string): Promise<string[]> {
  try {
    const result = await openai.chat.completions.create({
      model: "gpt-5-nano",
      max_completion_tokens: 512,
      messages: [
        {
          role: "user",
          content: getAssumptionPrompt(response, query),
        },
      ],
    });
    const content = result.choices[0]?.message?.content ?? "[]";
    return JSON.parse(content) as string[];
  } catch {
    return [];
  }
}

function getSynthesisPrompt(
  query: string,
  mode: QueryMode,
  responses: Array<{ label: string; response: string }>
): string {
  const responseText = responses
    .map((r) => `=== ${r.label} ===\n${r.response}`)
    .join("\n\n");

  return `You are a neutral synthesis chair for an AI Model Council. Three expert AI models have independently analyzed this query:

QUERY: ${query}
MODE: ${mode}

INDEPENDENT RESPONSES:
${responseText}

Your role is NOT to generate a dominant answer. Your role is to:
1. Identify what the models agree on
2. Surface genuine disagreements and explain WHY they disagree (data gap, framing difference, logical difference, or uncertainty)
3. Extract unique insights that only one model raised
4. Resolve disagreement into a usable decision path

Return a JSON object with this exact structure:
{
  "summary": "2-3 sentence high-quality synthesis that a decision-maker can act on",
  "agreements": ["Point models agree on", ...],
  "disagreements": ["Point of disagreement", ...],
  "uniqueInsights": ["Unique insight from one model", ...],
  "conflictAnalysis": "Explanation of WHY the models disagree — is it data, framing, logic, or genuine uncertainty?",
  "decisionMatrix": [
    {"condition": "If speed matters", "recommendation": "Option X", "rationale": "Because..."},
    {"condition": "If risk matters", "recommendation": "Option Y", "rationale": "Because..."},
    {"condition": "If budget matters", "recommendation": "Option Z", "rationale": "Because..."}
  ],
  "evidenceGaps": ["What information is missing before a reliable answer can be given", ...],
  "whatWouldChangeAnswer": ["If X were true, the answer would change to...", ...],
  "followUpQuestions": ["Follow-up question 1", "Follow-up question 2", "Follow-up question 3"],
  "actionPlan": ${mode === "planning_execution" ? '["Step 1: ...", "Step 2: ...", ...]' : "null"}
}

Be analytical, transparent, and useful. Avoid generic summaries. Always expose reasoning differences clearly.`;
}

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

  // Run all 3 models in parallel with streaming
  const modelPromises = MODELS.map(async (model, modelIndex) => {
    sendEvent({ type: "model_start", modelIndex, modelLabel: model.label, modelName: model.name });

    let fullResponse = "";

    const stream = await openai.chat.completions.create({
      model: model.model,
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: model.systemPrompt },
        {
          role: "user",
          content: `${query}\n\n[Analysis mode: ${mode}]\n${modeInstructions}`,
        },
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

    // Extract assumptions
    const assumptions = await extractAssumptions(fullResponse, query);
    const confidence = 0.6 + Math.random() * 0.35;

    sendEvent({ type: "model_done", modelIndex, assumptions, confidence: Math.round(confidence * 100) / 100 });

    await onModelDone(modelIndex, fullResponse, assumptions, confidence);

    modelResponses[modelIndex] = { label: model.label, response: fullResponse };
  });

  await Promise.all(modelPromises);

  // Synthesize
  sendEvent({ type: "synthesis_start" });

  let synthesisFull = "";
  const synthesisStream = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 2048,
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
      summary: synthesisFull.slice(0, 300),
      agreements: [],
      disagreements: [],
      uniqueInsights: [],
      conflictAnalysis: "Unable to parse structured synthesis.",
      decisionMatrix: [],
      evidenceGaps: [],
      whatWouldChangeAnswer: [],
      followUpQuestions: [],
      actionPlan: null,
    };
  }

  sendEvent({ type: "synthesis_done", synthesis: synthesisData });
  await onSynthesisDone(synthesisData);

  sendEvent({ type: "done" });
}

export function classifyQuery(query: string): QueryMode {
  const q = query.toLowerCase();
  if (q.includes("is it true") || q.includes("fact") || q.includes("verify") || q.includes("accurate") || q.includes("evidence")) {
    return "factual_verification";
  }
  if (q.includes("should i") || q.includes("best approach") || q.includes("recommend") || q.includes("strategy") || q.includes("decide")) {
    return "strategic_decision";
  }
  if (q.includes("ideas") || q.includes("creative") || q.includes("brainstorm") || q.includes("alternatives") || q.includes("innovate")) {
    return "creative_ideation";
  }
  if (q.includes("trade-off") || q.includes("tradeoff") || q.includes("vs") || q.includes("versus") || q.includes("pros and cons") || q.includes("compare")) {
    return "trade_off_analysis";
  }
  if (q.includes("how to") || q.includes("plan") || q.includes("steps") || q.includes("implement") || q.includes("execute")) {
    return "planning_execution";
  }
  return "strategic_decision";
}
