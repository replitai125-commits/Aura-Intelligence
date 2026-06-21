import { pgTable, serial, text, integer, timestamp, jsonb, real, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const councilSessionsTable = pgTable(
  "council_sessions",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id"),
    query: text("query").notNull(),
    mode: text("mode").notNull().default("strategic_decision"),
    status: text("status").notNull().default("pending"),
    outcomeStatus: text("outcome_status").notNull().default("pending"),
    documentName: text("document_name"),
    documentContext: text("document_context"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("council_sessions_user_id_idx").on(table.userId),
    index("council_sessions_status_idx").on(table.status),
    index("council_sessions_created_at_idx").on(table.createdAt),
  ],
);

export const insertCouncilSessionSchema = createInsertSchema(councilSessionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCouncilSession = z.infer<typeof insertCouncilSessionSchema>;
export type CouncilSession = typeof councilSessionsTable.$inferSelect;

export const modelResponsesTable = pgTable(
  "model_responses",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id").notNull().references(() => councilSessionsTable.id, { onDelete: "cascade" }),
    modelName: text("model_name").notNull(),
    modelLabel: text("model_label").notNull(),
    response: text("response").notNull(),
    assumptions: jsonb("assumptions").notNull().default([]),
    confidence: real("confidence"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("model_responses_session_id_idx").on(table.sessionId),
  ],
);

export const insertModelResponseSchema = createInsertSchema(modelResponsesTable).omit({ id: true, createdAt: true });
export type InsertModelResponse = z.infer<typeof insertModelResponseSchema>;
export type ModelResponse = typeof modelResponsesTable.$inferSelect;

export const councilSynthesesTable = pgTable(
  "council_syntheses",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id").notNull().references(() => councilSessionsTable.id, { onDelete: "cascade" }),
    summary: text("summary").notNull(),
    agreements: jsonb("agreements").notNull().default([]),
    disagreements: jsonb("disagreements").notNull().default([]),
    uniqueInsights: jsonb("unique_insights").notNull().default([]),
    conflictAnalysis: text("conflict_analysis").notNull(),
    decisionMatrix: jsonb("decision_matrix").notNull().default([]),
    evidenceGaps: jsonb("evidence_gaps").notNull().default([]),
    whatWouldChangeAnswer: jsonb("what_would_change_answer").notNull().default([]),
    followUpQuestions: jsonb("follow_up_questions").notNull().default([]),
    actionPlan: jsonb("action_plan"),
    confidenceScore: integer("confidence_score"),
    confidenceLabel: text("confidence_label"),
    confidenceExplanation: text("confidence_explanation"),
    riskLevel: text("risk_level"),
    executiveSummary: jsonb("executive_summary"),
    scenarioAnalysis: jsonb("scenario_analysis"),
    contrarianView: text("contrarian_view"),
    benchmarkContext: text("benchmark_context"),
    questionQuality: jsonb("question_quality"),
    modelContributions: jsonb("model_contributions"),
    disagreementPoints: jsonb("disagreement_points"),
    resolutionEngine: jsonb("resolution_engine"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("council_syntheses_session_id_idx").on(table.sessionId),
  ],
);

export const insertCouncilSynthesisSchema = createInsertSchema(councilSynthesesTable).omit({ id: true, createdAt: true });
export type InsertCouncilSynthesis = z.infer<typeof insertCouncilSynthesisSchema>;
export type CouncilSynthesis = typeof councilSynthesesTable.$inferSelect;

