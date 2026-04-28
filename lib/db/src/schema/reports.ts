import { pgTable, serial, integer, text, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const reportTypeEnum = pgEnum("report_type", [
  "blood_test",
  "urinalysis",
  "x_ray",
  "ecg",
  "malaria_test",
  "typhoid_test",
  "other",
]);

export const reportsTable = pgTable("reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  reportType: reportTypeEnum("report_type").notNull(),
  fileUrl: text("file_url"),
  fileType: text("file_type"),
  notes: text("notes"),
  analysisResult: jsonb("analysis_result"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertReportSchema = createInsertSchema(reportsTable).omit({ id: true, createdAt: true });
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reportsTable.$inferSelect;
