/**
 * PDF Export — generates a print-ready HTML document from council session data
 * and opens it in a new tab. Users can then use browser Print → Save as PDF.
 * No external packages required.
 */

interface SynthesisForExport {
  summary?: string;
  agreements?: string[];
  disagreements?: string[];
  conflictAnalysis?: string;
  actionPlan?: string[];
  decisionMatrix?: Array<{ option?: string; pros?: string[]; cons?: string[]; score?: number }>;
  confidenceScore?: number;
  confidenceLabel?: string;
  riskLevel?: string;
  executiveSummary?: {
    recommendation?: string;
    confidence?: string;
    biggestRisk?: string;
    nextAction?: string;
  };
  scenarioAnalysis?: { bestCase?: string; expectedCase?: string; worstCase?: string };
  contrarianView?: string;
}

interface ModelResponseForExport {
  modelLabel?: string;
  response?: string;
  confidence?: number;
}

interface SessionForExport {
  id: number;
  query: string;
  mode: string;
  createdAt: string;
  synthesis: SynthesisForExport | null;
  modelResponses?: ModelResponseForExport[];
}

function esc(str: string | undefined | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function list(items: string[] | undefined): string {
  if (!items?.length) return "<p style='color:#6b7280'>None identified.</p>";
  return `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
}

function section(title: string, content: string): string {
  return `
    <div class="section">
      <h2>${esc(title)}</h2>
      ${content}
    </div>`;
}

export function exportSessionToPDF(session: SessionForExport): void {
  const s = session.synthesis;
  const date = new Date(session.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const execSummaryHtml = s?.executiveSummary ? `
    <div class="exec-summary">
      <div class="exec-row"><strong>Recommendation:</strong> ${esc(s.executiveSummary.recommendation)}</div>
      <div class="exec-row"><strong>Confidence:</strong> ${esc(s.executiveSummary.confidence)}</div>
      <div class="exec-row"><strong>Biggest Risk:</strong> ${esc(s.executiveSummary.biggestRisk)}</div>
      <div class="exec-row"><strong>Next Action:</strong> ${esc(s.executiveSummary.nextAction)}</div>
    </div>` : "";

  const confidenceHtml = s?.confidenceScore !== undefined ? `
    <div class="confidence-badge">
      ${esc(s.confidenceLabel ?? "")} — ${s.confidenceScore}% confidence
      ${s.riskLevel ? ` · ${esc(s.riskLevel)} Risk` : ""}
    </div>` : "";

  const scenarioHtml = s?.scenarioAnalysis ? section("Scenario Analysis", `
    <div class="scenarios">
      <div class="scenario best"><strong>Best Case</strong><p>${esc(s.scenarioAnalysis.bestCase)}</p></div>
      <div class="scenario expected"><strong>Expected Case</strong><p>${esc(s.scenarioAnalysis.expectedCase)}</p></div>
      <div class="scenario worst"><strong>Worst Case</strong><p>${esc(s.scenarioAnalysis.worstCase)}</p></div>
    </div>`) : "";

  const matrixHtml = s?.decisionMatrix?.length ? section("Decision Matrix", `
    <table>
      <thead><tr><th>Option</th><th>Pros</th><th>Cons</th><th>Score</th></tr></thead>
      <tbody>
        ${s.decisionMatrix.map((row) => `
          <tr>
            <td>${esc(row.option)}</td>
            <td><ul>${(row.pros ?? []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></td>
            <td><ul>${(row.cons ?? []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul></td>
            <td>${row.score !== undefined ? row.score : "—"}</td>
          </tr>`).join("")}
      </tbody>
    </table>`) : "";

  const actionPlanHtml = s?.actionPlan?.length ? section("Action Plan", `
    <ol>${s.actionPlan.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>`) : "";

  const modelResponsesHtml = session.modelResponses?.length ? section("Expert Model Responses", `
    ${session.modelResponses.map((m) => `
      <div class="model-response">
        <h3>${esc(m.modelLabel)}</h3>
        ${m.confidence !== undefined ? `<div class="model-confidence">Confidence: ${Math.round(m.confidence * 100)}%</div>` : ""}
        <p>${esc(m.response)}</p>
      </div>`).join("")}`) : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Council Report — ${esc(session.query).slice(0, 60)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Georgia', serif; font-size: 13px; line-height: 1.7; color: #1a1a2e; background: #fff; padding: 0; }
  .page { max-width: 800px; margin: 0 auto; padding: 48px 48px 64px; }
  .header { border-bottom: 2px solid #1a1a2e; padding-bottom: 24px; margin-bottom: 32px; }
  .header .logo { font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; color: #6366f1; font-family: sans-serif; font-weight: 700; margin-bottom: 12px; }
  .header h1 { font-size: 22px; font-weight: 700; line-height: 1.3; margin-bottom: 8px; }
  .header .meta { font-size: 11px; color: #6b7280; font-family: sans-serif; }
  .confidence-badge { display: inline-block; background: #f0f0ff; border: 1px solid #6366f1; color: #4338ca; font-family: sans-serif; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 20px; margin-bottom: 24px; }
  .exec-summary { background: #f8f8ff; border-left: 3px solid #6366f1; padding: 16px 20px; margin-bottom: 24px; border-radius: 0 8px 8px 0; }
  .exec-row { margin-bottom: 6px; font-size: 12px; font-family: sans-serif; }
  .section { margin-bottom: 32px; }
  .section h2 { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #374151; font-family: sans-serif; margin-bottom: 12px; padding-bottom: 6px; border-bottom: 1px solid #e5e7eb; }
  p { margin-bottom: 10px; }
  ul, ol { padding-left: 20px; margin-bottom: 10px; }
  li { margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-family: sans-serif; font-size: 11px; }
  th { background: #f3f4f6; text-align: left; padding: 8px 10px; font-weight: 600; }
  td { padding: 7px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  .scenarios { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .scenario { padding: 12px 14px; border-radius: 6px; font-family: sans-serif; font-size: 11px; }
  .scenario strong { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
  .scenario p { margin: 0; color: #374151; }
  .best { background: #f0fdf4; border: 1px solid #bbf7d0; }
  .expected { background: #eff6ff; border: 1px solid #bfdbfe; }
  .worst { background: #fff7ed; border: 1px solid #fed7aa; }
  .model-response { margin-bottom: 20px; padding: 14px; background: #f9fafb; border-radius: 6px; font-family: sans-serif; }
  .model-response h3 { font-size: 12px; font-weight: 700; margin-bottom: 4px; color: #374151; }
  .model-confidence { font-size: 10px; color: #6b7280; margin-bottom: 8px; }
  .model-response p { font-size: 11px; color: #4b5563; font-family: Georgia, serif; }
  .footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-family: sans-serif; font-size: 10px; color: #9ca3af; display: flex; justify-content: space-between; }
  @media print {
    body { font-size: 11px; }
    .page { padding: 24px; max-width: 100%; }
    .scenarios { break-inside: avoid; }
    .section { break-inside: avoid; }
  }
</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="logo">⬡ Council AI — Decision Report</div>
    <h1>${esc(session.query)}</h1>
    <div class="meta">Generated ${date} · Mode: ${esc(session.mode.replace(/_/g, " "))} · Session #${session.id}</div>
  </div>

  ${confidenceHtml}
  ${execSummaryHtml}

  ${s?.summary ? section("Council Summary", `<p>${esc(s.summary)}</p>`) : ""}
  ${s?.agreements?.length ? section("Points of Agreement", list(s.agreements)) : ""}
  ${s?.disagreements?.length ? section("Points of Disagreement", list(s.disagreements)) : ""}
  ${s?.conflictAnalysis ? section("Conflict Analysis", `<p>${esc(s.conflictAnalysis)}</p>`) : ""}
  ${scenarioHtml}
  ${s?.contrarianView ? section("Contrarian View", `<p>${esc(s.contrarianView)}</p>`) : ""}
  ${matrixHtml}
  ${actionPlanHtml}
  ${modelResponsesHtml}

  <div class="footer">
    <span>Council AI · council.replit.app</span>
    <span>3 expert models · synthesized by GPT-4.1</span>
  </div>
</div>
<script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) {
    win.addEventListener("afterprint", () => URL.revokeObjectURL(url));
  }
}
