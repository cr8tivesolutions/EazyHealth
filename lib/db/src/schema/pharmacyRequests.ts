import { pgTable, serial, integer, text, timestamp, pgEnum, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { pharmaciesTable } from "./pharmacies";

export const pharmacyRequestStatusEnum = pgEnum("pharmacy_request_status", [
  "pending",
  "fulfilled",
  "declined",
]);

export const pharmacyRequestsTable = pgTable(
  "pharmacy_requests",
  {
    id: serial("id").primaryKey(),
    patientUserId: integer("patient_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    pharmacyId: integer("pharmacy_id")
      .notNull()
      .references(() => pharmaciesTable.id, { onDelete: "cascade" }),
    medicationName: text("medication_name").notNull(),
    note: text("note"),
    status: pharmacyRequestStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("pharmacy_requests_pharmacy_id_idx").on(t.pharmacyId),
    index("pharmacy_requests_patient_user_id_idx").on(t.patientUserId),
  ],
);

export const insertPharmacyRequestSchema = createInsertSchema(pharmacyRequestsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertPharmacyRequest = z.infer<typeof insertPharmacyRequestSchema>;
export type PharmacyRequest = typeof pharmacyRequestsTable.$inferSelect;
