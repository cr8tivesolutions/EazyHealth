import { Router } from "express";
import { db, consultationsTable, doctorsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { CreateConsultationBody } from "@workspace/api-zod";
import { formatDoctor } from "./doctors.js";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  const rows = await db
    .select({
      consultation: consultationsTable,
      doctor: doctorsTable,
    })
    .from(consultationsTable)
    .leftJoin(doctorsTable, eq(consultationsTable.doctorId, doctorsTable.id))
    .where(eq(consultationsTable.userId, req.userId!))
    .orderBy(desc(consultationsTable.scheduledAt));

  res.json(rows.map((r) => formatConsultation(r.consultation, r.doctor)));
});

router.post("/", async (req, res) => {
  const parsed = CreateConsultationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { doctorId, scheduledAt, durationMinutes, reason } = parsed.data;

  const [doctor] = await db
    .select()
    .from(doctorsTable)
    .where(eq(doctorsTable.id, doctorId))
    .limit(1);

  if (!doctor || !doctor.isActive) {
    res.status(404).json({ error: "Doctor not available" });
    return;
  }

  const scheduled = new Date(scheduledAt);
  if (isNaN(scheduled.getTime()) || scheduled.getTime() < Date.now()) {
    res.status(400).json({ error: "Scheduled time must be in the future" });
    return;
  }

  const [consultation] = await db
    .insert(consultationsTable)
    .values({
      userId: req.userId!,
      doctorId,
      scheduledAt: scheduled,
      durationMinutes: durationMinutes ?? 30,
      reason,
      status: "pending",
    })
    .returning();

  if (!consultation) {
    res.status(500).json({ error: "Failed to create consultation" });
    return;
  }

  res.status(201).json(formatConsultation(consultation, doctor));
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid consultation ID" });
    return;
  }

  const [row] = await db
    .select({ consultation: consultationsTable, doctor: doctorsTable })
    .from(consultationsTable)
    .leftJoin(doctorsTable, eq(consultationsTable.doctorId, doctorsTable.id))
    .where(eq(consultationsTable.id, id))
    .limit(1);

  if (!row || row.consultation.userId !== req.userId) {
    res.status(404).json({ error: "Consultation not found" });
    return;
  }

  res.json(formatConsultation(row.consultation, row.doctor));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid consultation ID" });
    return;
  }

  const [existing] = await db
    .select()
    .from(consultationsTable)
    .where(eq(consultationsTable.id, id))
    .limit(1);

  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: "Consultation not found" });
    return;
  }

  if (existing.status !== "pending") {
    res.status(400).json({ error: "Only pending consultations can be cancelled" });
    return;
  }

  const [updated] = await db
    .update(consultationsTable)
    .set({ status: "cancelled" })
    .where(eq(consultationsTable.id, id))
    .returning();

  const [doctor] = await db
    .select()
    .from(doctorsTable)
    .where(eq(doctorsTable.id, existing.doctorId))
    .limit(1);

  res.json(formatConsultation(updated!, doctor ?? null));
});

export function formatConsultation(
  consultation: typeof consultationsTable.$inferSelect,
  doctor: typeof doctorsTable.$inferSelect | null,
  patient?: { name: string; email: string } | null,
) {
  return {
    id: consultation.id,
    userId: consultation.userId,
    doctorId: consultation.doctorId,
    scheduledAt: consultation.scheduledAt,
    durationMinutes: consultation.durationMinutes,
    reason: consultation.reason,
    status: consultation.status,
    meetingLink: consultation.meetingLink,
    adminNotes: consultation.adminNotes,
    createdAt: consultation.createdAt,
    doctor: doctor ? formatDoctor(doctor) : null,
    patientName: patient?.name ?? null,
    patientEmail: patient?.email ?? null,
  };
}

export default router;
