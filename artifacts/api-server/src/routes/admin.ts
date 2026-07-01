import { Router } from "express";
import {
  db,
  usersTable,
  reportsTable,
  pharmaciesTable,
  remindersTable,
  consultationsTable,
  doctorsTable,
} from "@workspace/db";
import { desc, count, eq } from "drizzle-orm";
import { requireAdmin } from "../lib/auth.js";
import {
  UpdateAdminConsultationBody,
  UpdateUserRoleBody,
  CreateAdminDoctorBody,
  UpdateAdminDoctorBody,
  CreateAdminPharmacyBody,
  UpdateAdminPharmacyBody,
} from "@workspace/api-zod";
import { formatConsultation } from "./consultations.js";
import { formatDoctor } from "./doctors.js";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";

const router = Router();

router.use(requireAdmin);

router.get("/stats", async (_req, res) => {
  const [userCount] = await db.select({ count: count() }).from(usersTable);
  const [reportCount] = await db.select({ count: count() }).from(reportsTable);
  const [pharmacyCount] = await db.select({ count: count() }).from(pharmaciesTable);
  const [reminderCount] = await db.select({ count: count() }).from(remindersTable);

  const reportsByType = await db
    .select({
      type: reportsTable.reportType,
      count: count(),
    })
    .from(reportsTable)
    .groupBy(reportsTable.reportType);

  const recentReports = await db
    .select()
    .from(reportsTable)
    .orderBy(desc(reportsTable.createdAt))
    .limit(5);

  res.json({
    totalUsers: userCount?.count ?? 0,
    totalReports: reportCount?.count ?? 0,
    totalPharmacies: pharmacyCount?.count ?? 0,
    totalReminders: reminderCount?.count ?? 0,
    reportsByType: reportsByType.map((r) => ({ type: r.type, count: Number(r.count) })),
    recentReports: recentReports.map((r) => ({
      id: r.id,
      userId: r.userId,
      title: r.title,
      reportType: r.reportType,
      fileUrl: r.fileUrl,
      fileType: r.fileType,
      notes: r.notes,
      analysisResult: r.analysisResult,
      createdAt: r.createdAt,
    })),
  });
});

router.get("/users", async (_req, res) => {
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  res.json(
    users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt,
    }))
  );
});

router.get("/consultations", async (_req, res) => {
  const rows = await db
    .select({
      consultation: consultationsTable,
      doctor: doctorsTable,
      patient: usersTable,
    })
    .from(consultationsTable)
    .leftJoin(doctorsTable, eq(consultationsTable.doctorId, doctorsTable.id))
    .leftJoin(usersTable, eq(consultationsTable.userId, usersTable.id))
    .orderBy(desc(consultationsTable.scheduledAt));

  res.json(
    rows.map((r) =>
      formatConsultation(
        r.consultation,
        r.doctor,
        r.patient ? { name: r.patient.name, email: r.patient.email } : null,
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

  const parsed = UpdateAdminConsultationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const updates: Partial<typeof consultationsTable.$inferInsert> = {};
  if (parsed.data.status !== undefined) {
    updates.status = parsed.data.status as typeof consultationsTable.$inferInsert["status"];
  }
  if (parsed.data.meetingLink !== undefined) {
    if (parsed.data.meetingLink === null || parsed.data.meetingLink === "") {
      updates.meetingLink = null;
    } else {
      try {
        const url = new URL(parsed.data.meetingLink);
        if (url.protocol !== "https:") {
          res.status(400).json({ error: "Meeting link must use https://" });
          return;
        }
        updates.meetingLink = url.toString();
      } catch {
        res.status(400).json({ error: "Meeting link must be a valid URL" });
        return;
      }
    }
  }
  if (parsed.data.adminNotes !== undefined) updates.adminNotes = parsed.data.adminNotes;

  const [updated] = await db
    .update(consultationsTable)
    .set(updates)
    .where(eq(consultationsTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Consultation not found" });
    return;
  }

  const [doctor] = await db
    .select()
    .from(doctorsTable)
    .where(eq(doctorsTable.id, updated.doctorId))
    .limit(1);
  const [patient] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, updated.userId))
    .limit(1);

  res.json(
    formatConsultation(
      updated,
      doctor ?? null,
      patient ? { name: patient.name, email: patient.email } : null,
    ),
  );
});

router.get("/reports", async (_req, res) => {
  const reports = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt));
  res.json(
    reports.map((r) => ({
      id: r.id,
      userId: r.userId,
      title: r.title,
      reportType: r.reportType,
      fileUrl: r.fileUrl,
      fileType: r.fileType,
      notes: r.notes,
      analysisResult: r.analysisResult,
      createdAt: r.createdAt,
    }))
  );
});

router.patch("/users/:id/role", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  const parsed = UpdateUserRoleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runUserRoleChangeWorkflow({
    userId: id,
    role: parsed.data.role,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    id: result.user.id,
    name: result.user.name,
    email: result.user.email,
    phone: result.user.phone,
    role: result.user.role,
    createdAt: result.user.createdAt,
  });
});

router.post("/users/:id/reset-password", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  const result = await OrchestratorService.runAdminPasswordResetWorkflow({
    userId: id,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    temporaryPassword: result.temporaryPassword,
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      phone: result.user.phone,
      role: result.user.role,
      createdAt: result.user.createdAt,
    },
  });
});

router.get("/doctors", async (_req, res) => {
  const doctors = await db.select().from(doctorsTable).orderBy(desc(doctorsTable.id));
  res.json(doctors.map(formatDoctor));
});

router.post("/doctors", async (req, res) => {
  const parsed = CreateAdminDoctorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runDoctorUpsertWorkflow({
    mode: "create",
    fields: parsed.data,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.status(201).json(formatDoctor(result.doctor));
});

router.patch("/doctors/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid doctor ID" });
    return;
  }

  const parsed = UpdateAdminDoctorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runDoctorUpsertWorkflow({
    mode: "update",
    doctorId: id,
    fields: parsed.data,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json(formatDoctor(result.doctor));
});

router.get("/pharmacies", async (_req, res) => {
  const pharmacies = await db.select().from(pharmaciesTable).orderBy(desc(pharmaciesTable.id));
  res.json(pharmacies);
});

router.post("/pharmacies", async (req, res) => {
  const parsed = CreateAdminPharmacyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runPharmacyUpsertWorkflow({
    mode: "create",
    fields: parsed.data,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.status(201).json(result.pharmacy);
});

router.patch("/pharmacies/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid pharmacy ID" });
    return;
  }

  const parsed = UpdateAdminPharmacyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runPharmacyUpsertWorkflow({
    mode: "update",
    pharmacyId: id,
    fields: parsed.data,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json(result.pharmacy);
});

export default router;
