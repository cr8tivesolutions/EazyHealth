import { Router } from "express";
import { db, consultationsTable, usersTable, doctorsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireDoctor } from "../lib/auth.js";
import {
  UpdateDoctorConsultationBody,
  MarkDoctorNotificationsReadBody,
  UpdateDoctorAvailabilityBody,
} from "@workspace/api-zod";
import { formatConsultation, loadAccessByConsultation } from "./consultations.js";
import { formatDoctor } from "./doctors.js";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";
import type { notificationsTable } from "@workspace/db";

const router = Router();

router.use(requireDoctor);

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

router.get("/profile", async (req, res) => {
  const result = await OrchestratorService.runDoctorProfileWorkflow({
    doctorUserId: req.userId!,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }
  res.json(formatDoctor(result.doctor));
});

router.patch("/availability", async (req, res) => {
  const parsed = UpdateDoctorAvailabilityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runDoctorAvailabilityUpdateWorkflow({
    doctorUserId: req.userId!,
    availableDays: parsed.data.availableDays,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }
  res.json(formatDoctor(result.doctor));
});

router.get("/consultations", async (req, res) => {
  const [doctor] = await db
    .select()
    .from(doctorsTable)
    .where(eq(doctorsTable.userId, req.userId!))
    .limit(1);

  if (!doctor) {
    res.status(403).json({ error: "No doctor profile linked to this account" });
    return;
  }

  const rows = await db
    .select({ consultation: consultationsTable, patient: usersTable })
    .from(consultationsTable)
    .leftJoin(usersTable, eq(consultationsTable.userId, usersTable.id))
    .where(eq(consultationsTable.doctorId, doctor.id))
    .orderBy(desc(consultationsTable.scheduledAt));

  const accessByConsultation = await loadAccessByConsultation(
    rows.map((r) => ({ id: r.consultation.id, status: r.consultation.status })),
  );

  res.json(
    rows.map((r) =>
      formatConsultation(
        r.consultation,
        doctor,
        r.patient ? { name: r.patient.name, email: r.patient.email } : null,
        accessByConsultation.get(r.consultation.id),
      ),
    ),
  );
});

router.patch("/consultations/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid consultation ID" });
    return;
  }

  const parsed = UpdateDoctorConsultationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runDoctorConsultationUpdateWorkflow({
    doctorUserId: req.userId!,
    consultationId: id,
    status: parsed.data.status,
    meetingLink: parsed.data.meetingLink,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  const [patient] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, result.consultation.userId))
    .limit(1);

  const accessByConsultation = await loadAccessByConsultation([
    { id: result.consultation.id, status: result.consultation.status },
  ]);

  res.json(
    formatConsultation(
      result.consultation,
      result.doctor,
      patient ? { name: patient.name, email: patient.email } : null,
      accessByConsultation.get(result.consultation.id),
    ),
  );
});

router.get("/consultations/:id/report", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid consultation ID" });
    return;
  }

  const result = await OrchestratorService.runDoctorReportViewWorkflow({
    doctorUserId: req.userId!,
    consultationId: id,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    id: result.report.id,
    userId: result.report.userId,
    title: result.report.title,
    reportType: result.report.reportType,
    fileUrl: result.report.fileUrl,
    fileType: result.report.fileType,
    notes: result.report.notes,
    analysisResult: result.report.analysisResult,
    createdAt: result.report.createdAt,
  });
});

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
  const parsed = MarkDoctorNotificationsReadBody.safeParse(req.body ?? {});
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

export default router;
