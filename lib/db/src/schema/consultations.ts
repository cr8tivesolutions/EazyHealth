import { pgTable, serial, integer, text, timestamp, pgEnum, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { doctorsTable } from "./doctors";

export const consultationStatusEnum = pgEnum("consultation_status", [
  "pending",
  "confirmed",
  "completed",
  "cancelled",
]);

export const consultationsTable = pgTable(
  "consultations",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    doctorId: integer("doctor_id")
      .notNull()
      .references(() => doctorsTable.id, { onDelete: "cascade" }),
    scheduledAt: timestamp("scheduled_at").notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(30),
    reason: text("reason").notNull(),
    status: consultationStatusEnum("status").notNull().default("pending"),
    meetingLink: text("meeting_link"),
    adminNotes: text("admin_notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("consultations_user_id_idx").on(t.userId),
    index("consultations_doctor_id_idx").on(t.doctorId),
    index("consultations_scheduled_at_idx").on(t.scheduledAt),
    index("consultations_status_idx").on(t.status),
  ],
);

export const insertConsultationSchema = createInsertSchema(consultationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertConsultation = z.infer<typeof insertConsultationSchema>;
export type Consultation = typeof consultationsTable.$inferSelect;
