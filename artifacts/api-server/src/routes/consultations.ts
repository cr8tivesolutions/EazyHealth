import { Router } from "express";
import {
  db,
  consultationsTable,
  doctorsTable,
  consultationReportAccessTable,
} from "@workspace/db";
import { eq, desc, inArray } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { CreateConsultationBody, MarkPatientNotificationsReadBody } from "@workspace/api-zod";
import { formatDoctor } from "./doctors.js";
import { OrchestratorService, accessIsActive } from "../orchestrator/OrchestratorService.js";
import type { notificationsTable } from "@workspace/db";

const router = Router();

router.use(requireAuth);

function formatNotification(n: typeof notificationsTable.$inferSelect) {
  return {
    id: n.id,
    type: n.type,
    message: n.message,
    isRead: n.isRead,
    consultationId: n.consultationId,
    reportId: n.reportId,
    createdAt: n.createdAt,
  };
}

router.get("/notifications", async (req, res) => {
  const result = await OrchestratorService.runProviderNotificationsWorkflow({
    userId: req.userId!,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    notifications: result.notifications.map(formatNotification),
    unreadCount: result.unreadCount,
  });
});

router.post("/notifications/read", async (req, res) => {
  const parsed = MarkPatientNotificationsReadBody.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runMarkNotificationsReadWorkflow({
    userId: req.userId!,
    ids: parsed.data.ids,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    notifications: result.notifications.map(formatNotification),
    unreadCount: result.unreadCount,
  });
});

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

  const accessByConsultation = await loadAccessByConsultation(
    rows.map((r) => ({ id: r.consultation.id, status: r.consultation.status })),
  );

  res.json(
    rows.map((r) =>
      formatConsultation(
        r.consultation,
        r.doctor,
        null,
        accessByConsultation.get(r.consultation.id),
      ),
    ),
  );
});

router.post("/", async (req, res) => {
  const parsed = CreateConsultationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runConsultationBookingWorkflow({
    userId: req.userId!,
    doctorId: parsed.data.doctorId,
    scheduledAt: parsed.data.scheduledAt,
    durationMinutes: parsed.data.durationMinutes,
    reason: parsed.data.reason,
    reportId: parsed.data.reportId,
    shareReportConsent: parsed.data.shareReportConsent,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.status(201).json(
    formatConsultation(result.consultation, result.doctor, null, {
      sharedReportId: result.sharedReportId,
      hasSharedReport: result.sharedReportId !== null,
    }),
  );
});

router.delete("/:id/report-access", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid consultation ID" });
    return;
  }

  const result = await OrchestratorService.runRevokeReportAccessWorkflow({
    userId: req.userId!,
    consultationId: id,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  const [doctor] = await db
    .select()
    .from(doctorsTable)
    .where(eq(doctorsTable.id, result.consultation.doctorId))
    .limit(1);

  res.json(
    formatConsultation(result.consultation, doctor ?? null, null, {
      sharedReportId: null,
      hasSharedReport: false,
    }),
  );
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

export async function loadAccessByConsultation(
  consultations: { id: number; status: string }[],
): Promise<Map<number, { sharedReportId: number | null; hasSharedReport: boolean }>> {
  const map = new Map<number, { sharedReportId: number | null; hasSharedReport: boolean }>();
  if (consultations.length === 0) return map;

  const statusById = new Map(consultations.map((c) => [c.id, c.status]));
  const rows = await db
    .select()
    .from(consultationReportAccessTable)
    .where(
      inArray(
        consultationReportAccessTable.consultationId,
        consultations.map((c) => c.id),
      ),
    )
    .orderBy(desc(consultationReportAccessTable.createdAt));

  for (const access of rows) {
    if (map.has(access.consultationId)) continue;
    const status = statusById.get(access.consultationId) ?? "";
    const active = accessIsActive(access, status);
    map.set(access.consultationId, {
      sharedReportId: active ? access.reportId : null,
      hasSharedReport: active,
    });
  }

  return map;
}

export function formatConsultation(
  consultation: typeof consultationsTable.$inferSelect,
  doctor: typeof doctorsTable.$inferSelect | null,
  patient?: { name: string; email: string } | null,
  access?: { sharedReportId: number | null; hasSharedReport: boolean },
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
    sharedReportId: access?.sharedReportId ?? null,
    hasSharedReport: access?.hasSharedReport ?? false,
  };
}

export default router;
