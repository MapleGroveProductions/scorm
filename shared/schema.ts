import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const conversions = pgTable("conversions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size").notNull(),
  slideCount: integer("slide_count"),
  status: text("status").notNull().default("pending"), // pending, processing, completed, error
  settings: jsonb("settings").notNull().default({}),
  outputPath: text("output_path"),
  progress: integer("progress").default(0),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertConversionSchema = createInsertSchema(conversions).pick({
  fileName: true,
  fileSize: true,
  settings: true,
});

export const conversionSettingsSchema = z.object({
  imageQuality: z.enum(["high", "medium", "low"]).default("medium"),
  includeNotes: z.boolean().default(true),
  autoAdvance: z.boolean().default(false),
  slideTiming: z.enum(["manual", "30sec", "1min", "2min", "5min"]).default("manual"),
  mobileOptimization: z.enum(["standard", "tablet", "phone"]).default("standard"),
});

export type ConversionSettings = z.infer<typeof conversionSettingsSchema>;
export type InsertConversion = z.infer<typeof insertConversionSchema>;
export type Conversion = typeof conversions.$inferSelect;
