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
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("council_syntheses_session_id_idx").on(table.sessionId),
  ],
);

export const insertCouncilSynthesisSchema = createInsertSchema(councilSynthesesTable).omit({ id: true, createdAt: true });
export type InsertCouncilSynthesis = z.infer<typeof insertCouncilSynthesisSchema>;
export type CouncilSynthesis = typeof councilSynthesesTable.$inferSelect;

export const decisionMemoryTable = pgTable(
  "decision_memory",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id"),
    sessionId: integer("session_id").references(() => councilSessionsTable.id, { onDelete: "set null" }),
    decisionSummary: text("decision_summary").notNull(),
    assumptions: jsonb("assumptions").notNull().default([]),
    outcomeStatus: text("outcome_status").notNull().default("pending"),
    followUpSessionId: integer("follow_up_session_id").references(() => councilSessionsTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("decision_memory_user_id_idx").on(table.userId),
    index("decision_memory_session_id_idx").on(table.sessionId),
  ],
);

export const insertDecisionMemorySchema = createInsertSchema(decisionMemoryTable).omit({ id: true, createdAt: true });
export type InsertDecisionMemory = z.infer<typeof insertDecisionMemorySchema>;
export type DecisionMemory = typeof decisionMemoryTable.$inferSelect;
