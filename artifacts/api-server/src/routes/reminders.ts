import { Router } from "express";
import { db, remindersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { CreateReminderBody, UpdateReminderBody } from "@workspace/api-zod";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";
import { MedicationAgent } from "../agents/medication/MedicationAgent.js";
import { ReminderAgent, hasValidReminderDates } from "../agents/reminder/ReminderAgent.js";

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
  if (!hasValidReminderDates(req.body)) {
    res.status(400).json({ error: "Use valid calendar dates in YYYY-MM-DD format" });
    return;
  }
  const parsed = CreateReminderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runReminderCreateWorkflow({
    userId: req.userId!,
    medicationName: parsed.data.medicationName,
    dosage: parsed.data.dosage,
    frequency: parsed.data.frequency,
    reminderTime: parsed.data.reminderTime,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    notes: parsed.data.notes,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.status(201).json(formatReminder(result.reminder));
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid reminder ID" });
    return;
  }

  if (!hasValidReminderDates(req.body)) {
    res.status(400).json({ error: "Use valid calendar dates in YYYY-MM-DD format" });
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
  const finalValues = { ...existing, ...updateData };
  const medication = await MedicationAgent.run(finalValues);
  if (!medication.ok) {
    res.status(medication.status).json({ error: medication.reason });
    return;
  }
  const schedule = await ReminderAgent.run(finalValues);
  if (!schedule.ok) {
    res.status(schedule.status).json({ error: schedule.reason });
    return;
  }
  const [updated] = await db
    .update(remindersTable)
    .set({
      ...(updateData.medicationName !== undefined && { medicationName: medication.normalized.medicationName }),
      ...(updateData.dosage !== undefined && { dosage: medication.normalized.dosage }),
      ...(updateData.frequency !== undefined && { frequency: medication.normalized.frequency }),
      ...(updateData.reminderTime !== undefined && { reminderTime: medication.normalized.reminderTime }),
      ...(updateData.startDate !== undefined && {
        startDate: schedule.normalized.startDate,
      }),
      ...(updateData.endDate !== undefined && {
        endDate: schedule.normalized.endDate,
      }),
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
