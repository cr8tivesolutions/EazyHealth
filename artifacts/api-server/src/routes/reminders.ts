import { Router } from "express";
import { db, remindersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { CreateReminderBody, UpdateReminderBody } from "@workspace/api-zod";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  const reminders = await db
    .select()
    .from(remindersTable)
    .where(eq(remindersTable.userId, req.userId!))
    .orderBy(desc(remindersTable.createdAt));

  res.json(reminders.map(formatReminder));
});

router.post("/", async (req, res) => {
  const parsed = CreateReminderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { medicationName, dosage, frequency, reminderTime, startDate, endDate, notes } = parsed.data;

  const [reminder] = await db
    .insert(remindersTable)
    .values({
      userId: req.userId!,
      medicationName,
      dosage,
      frequency: frequency as typeof remindersTable.$inferInsert["frequency"],
      reminderTime,
      startDate,
      endDate: endDate ?? null,
      notes: notes ?? null,
      isActive: true,
    })
    .returning();

  if (!reminder) {
    res.status(500).json({ error: "Failed to create reminder" });
    return;
  }

  res.status(201).json(formatReminder(reminder));
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid reminder ID" });
    return;
  }

  const parsed = UpdateReminderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const [existing] = await db.select().from(remindersTable).where(eq(remindersTable.id, id)).limit(1);
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }

  const updateData = parsed.data;
  const [updated] = await db
    .update(remindersTable)
    .set({
      ...(updateData.medicationName !== undefined && { medicationName: updateData.medicationName }),
      ...(updateData.dosage !== undefined && { dosage: updateData.dosage }),
      ...(updateData.frequency !== undefined && { frequency: updateData.frequency as typeof remindersTable.$inferInsert["frequency"] }),
      ...(updateData.reminderTime !== undefined && { reminderTime: updateData.reminderTime }),
      ...(updateData.startDate !== undefined && { startDate: updateData.startDate }),
      ...(updateData.endDate !== undefined && { endDate: updateData.endDate }),
      ...(updateData.notes !== undefined && { notes: updateData.notes }),
      ...(updateData.isActive !== undefined && { isActive: updateData.isActive }),
    })
    .where(eq(remindersTable.id, id))
    .returning();

  if (!updated) {
    res.status(500).json({ error: "Failed to update reminder" });
    return;
  }

  res.json(formatReminder(updated));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid reminder ID" });
    return;
  }

  const [existing] = await db.select().from(remindersTable).where(eq(remindersTable.id, id)).limit(1);
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }

  await db.delete(remindersTable).where(eq(remindersTable.id, id));
  res.json({ message: "Reminder deleted successfully" });
});

function formatReminder(reminder: typeof remindersTable.$inferSelect) {
  return {
    id: reminder.id,
    userId: reminder.userId,
    medicationName: reminder.medicationName,
    dosage: reminder.dosage,
    frequency: reminder.frequency,
    reminderTime: reminder.reminderTime,
    startDate: reminder.startDate,
    endDate: reminder.endDate,
    notes: reminder.notes,
    isActive: reminder.isActive,
    createdAt: reminder.createdAt,
  };
}

export default router;
