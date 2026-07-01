import { pgTable, serial, integer, text, boolean, timestamp, pgEnum, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { consultationsTable } from "./consultations";
import { reportsTable } from "./reports";
import { pharmacyRequestsTable } from "./pharmacyRequests";

export const notificationTypeEnum = pgEnum("notification_type", [
  "consultation_booked",
  "report_shared",
  "pharmacy_request",
  "consultation_confirmed",
  "consultation_completed",
  "consultation_cancelled",
  "meeting_link_set",
]);

export const notificationsTable = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    recipientUserId: integer("recipient_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").notNull(),
    consultationId: integer("consultation_id").references(() => consultationsTable.id, {
      onDelete: "cascade",
    }),
    reportId: integer("report_id").references(() => reportsTable.id, { onDelete: "cascade" }),
    pharmacyRequestId: integer("pharmacy_request_id").references(() => pharmacyRequestsTable.id, {
      onDelete: "cascade",
    }),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("notifications_recipient_user_id_idx").on(t.recipientUserId),
    index("notifications_is_read_idx").on(t.isRead),
  ],
);

export const insertNotificationSchema = createInsertSchema(notificationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notificationsTable.$inferSelect;
