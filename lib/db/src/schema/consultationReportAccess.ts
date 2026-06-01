import { pgTable, serial, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { doctorsTable } from "./doctors";
import { consultationsTable } from "./consultations";
import { reportsTable } from "./reports";

export const consultationReportAccessTable = pgTable(
  "consultation_report_access",
  {
    id: serial("id").primaryKey(),
    consultationId: integer("consultation_id")
      .notNull()
      .references(() => consultationsTable.id, { onDelete: "cascade" }),
    reportId: integer("report_id")
      .notNull()
      .references(() => reportsTable.id, { onDelete: "cascade" }),
    patientUserId: integer("patient_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    doctorId: integer("doctor_id")
      .notNull()
      .references(() => doctorsTable.id, { onDelete: "cascade" }),
    consentGiven: boolean("consent_given").notNull().default(false),
    consentGivenAt: timestamp("consent_given_at"),
    accessExpiresAt: timestamp("access_expires_at"),
    revokedAt: timestamp("revoked_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("consultation_report_access_consultation_id_idx").on(t.consultationId),
    index("consultation_report_access_doctor_id_idx").on(t.doctorId),
    index("consultation_report_access_patient_user_id_idx").on(t.patientUserId),
  ],
);

export const insertConsultationReportAccessSchema = createInsertSchema(
  consultationReportAccessTable,
).omit({ id: true, createdAt: true });
export type InsertConsultationReportAccess = z.infer<typeof insertConsultationReportAccessSchema>;
export type ConsultationReportAccess = typeof consultationReportAccessTable.$inferSelect;
