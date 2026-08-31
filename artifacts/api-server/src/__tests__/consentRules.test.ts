import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import {
  db,
  usersTable,
  doctorsTable,
  reportsTable,
  consultationsTable,
  consultationReportAccessTable,
  pool,
} from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import app from "../app.js";
import { signToken } from "../lib/auth.js";
import { ConsentAgent } from "../agents/consent/ConsentAgent.js";
import {
  OrchestratorService,
  accessIsActive,
} from "../orchestrator/OrchestratorService.js";

/**
 * Integration tests for the report-sharing consent rules. These run against the
 * shared dev Postgres, so every fixture uses a unique suffix and is torn down in
 * afterAll. We never touch or reseed pre-existing rows.
 */

const suffix = `consenttest-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

const createdUserIds: number[] = [];
const createdDoctorIds: number[] = [];

let patient: typeof usersTable.$inferSelect;
let otherPatient: typeof usersTable.$inferSelect;
let doctorUser: typeof usersTable.$inferSelect;
let otherDoctorUser: typeof usersTable.$inferSelect;
let doctorNoProfileUser: typeof usersTable.$inferSelect;
let adminUser: typeof usersTable.$inferSelect;
let pharmacyUser: typeof usersTable.$inferSelect;

let doctor: typeof doctorsTable.$inferSelect;
let otherDoctor: typeof doctorsTable.$inferSelect;

let patientReport: typeof reportsTable.$inferSelect;
let otherReport: typeof reportsTable.$inferSelect;

const futureDate = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const validReason = "Persistent headaches for the past two weeks";

async function makeUser(
  label: string,
  role: "patient" | "admin" | "doctor" | "pharmacy",
): Promise<typeof usersTable.$inferSelect> {
  const [user] = await db
    .insert(usersTable)
    .values({
      name: `${label} ${suffix}`,
      email: `${label}-${suffix}@example.test`,
      passwordHash: "not-a-real-hash",
      role,
    })
    .returning();
  createdUserIds.push(user!.id);
  return user!;
}

async function makeDoctor(
  label: string,
  userId: number | null,
): Promise<typeof doctorsTable.$inferSelect> {
  const [doc] = await db
    .insert(doctorsTable)
    .values({
      userId,
      name: `Dr ${label} ${suffix}`,
      specialty: "General",
      bio: "Test fixture doctor",
      isActive: true,
    })
    .returning();
  createdDoctorIds.push(doc!.id);
  return doc!;
}

async function makeReport(
  userId: number,
): Promise<typeof reportsTable.$inferSelect> {
  const [report] = await db
    .insert(reportsTable)
    .values({
      userId,
      title: `Report ${suffix}`,
      reportType: "blood_test",
    })
    .returning();
  return report!;
}

async function bookWithConsent(reportId: number): Promise<number> {
  const result = await OrchestratorService.runConsultationBookingWorkflow({
    userId: patient.id,
    doctorId: doctor.id,
    scheduledAt: futureDate(),
    reason: validReason,
    reportId,
    shareReportConsent: true,
  });
  if (!result.ok) throw new Error(`booking failed: ${result.reason}`);
  return result.consultation.id;
}

beforeAll(async () => {
  patient = await makeUser("patient", "patient");
  otherPatient = await makeUser("otherpatient", "patient");
  doctorUser = await makeUser("doctoruser", "doctor");
  otherDoctorUser = await makeUser("otherdoctoruser", "doctor");
  doctorNoProfileUser = await makeUser("doctornoprofile", "doctor");
  adminUser = await makeUser("admin", "admin");
  pharmacyUser = await makeUser("pharmacy", "pharmacy");

  doctor = await makeDoctor("linked", doctorUser.id);
  otherDoctor = await makeDoctor("other", otherDoctorUser.id);

  patientReport = await makeReport(patient.id);
  otherReport = await makeReport(otherPatient.id);
});

afterAll(async () => {
  // Deleting users cascades consultations, reports and access rows. Doctors use
  // ON DELETE SET NULL for userId, so they must be removed explicitly.
  if (createdUserIds.length > 0) {
    await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  }
  if (createdDoctorIds.length > 0) {
    await db.delete(doctorsTable).where(inArray(doctorsTable.id, createdDoctorIds));
  }
  await pool.end();
});

describe("ConsentAgent", () => {
  it("rejects sharing without explicit consent", async () => {
    const result = await ConsentAgent.run({
      patientUserId: patient.id,
      reportId: patientReport.id,
      shareReportConsent: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("rejects an unknown report", async () => {
    const result = await ConsentAgent.run({
      patientUserId: patient.id,
      reportId: 999_999_999,
      shareReportConsent: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });

  it("rejects sharing a report the patient does not own", async () => {
    const result = await ConsentAgent.run({
      patientUserId: patient.id,
      reportId: otherReport.id,
      shareReportConsent: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("accepts sharing an owned report with consent", async () => {
    const result = await ConsentAgent.run({
      patientUserId: patient.id,
      reportId: patientReport.id,
      shareReportConsent: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized.reportId).toBe(patientReport.id);
  });
});

describe("Booking workflow + consent", () => {
  it("creates an active access row when booking with reportId + consent", async () => {
    const consultationId = await bookWithConsent(patientReport.id);

    const [access] = await db
      .select()
      .from(consultationReportAccessTable)
      .where(eq(consultationReportAccessTable.consultationId, consultationId));

    expect(access).toBeDefined();
    expect(access!.reportId).toBe(patientReport.id);
    expect(access!.patientUserId).toBe(patient.id);
    expect(access!.doctorId).toBe(doctor.id);
    expect(access!.consentGiven).toBe(true);
    expect(access!.revokedAt).toBeNull();
  });

  it("fails the booking and creates no access when reportId is sent without consent", async () => {
    const result = await OrchestratorService.runConsultationBookingWorkflow({
      userId: patient.id,
      doctorId: doctor.id,
      scheduledAt: futureDate(),
      reason: validReason,
      reportId: patientReport.id,
      shareReportConsent: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("succeeds with no access row when no report is attached", async () => {
    const result = await OrchestratorService.runConsultationBookingWorkflow({
      userId: patient.id,
      doctorId: doctor.id,
      scheduledAt: futureDate(),
      reason: validReason,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.sharedReportId).toBeNull();
    const rows = await db
      .select()
      .from(consultationReportAccessTable)
      .where(eq(consultationReportAccessTable.consultationId, result.consultation.id));
    expect(rows).toHaveLength(0);
  });
});

describe("Doctor report view workflow", () => {
  it("lets the linked doctor read the report when access is active", async () => {
    const consultationId = await bookWithConsent(patientReport.id);
    const result = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorUser.id,
      consultationId,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.id).toBe(patientReport.id);
  });

  it("denies a doctor-role user with no doctor profile", async () => {
    const consultationId = await bookWithConsent(patientReport.id);
    const result = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorNoProfileUser.id,
      consultationId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("denies a different doctor not linked to the consultation", async () => {
    const consultationId = await bookWithConsent(patientReport.id);
    const result = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: otherDoctorUser.id,
      consultationId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });
});

describe("Revoke report access workflow", () => {
  it("blocks subsequent doctor reads after revoke", async () => {
    const consultationId = await bookWithConsent(patientReport.id);

    const before = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorUser.id,
      consultationId,
    });
    expect(before.ok).toBe(true);

    const revoke = await OrchestratorService.runRevokeReportAccessWorkflow({
      userId: patient.id,
      consultationId,
    });
    expect(revoke.ok).toBe(true);

    const after = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorUser.id,
      consultationId,
    });
    expect(after.ok).toBe(false);
    if (!after.ok) expect(after.status).toBe(403);
  });

  it("returns 404 when there is no shared report to revoke", async () => {
    const booking = await OrchestratorService.runConsultationBookingWorkflow({
      userId: patient.id,
      doctorId: doctor.id,
      scheduledAt: futureDate(),
      reason: validReason,
    });
    if (!booking.ok) throw new Error("setup booking failed");

    const result = await OrchestratorService.runRevokeReportAccessWorkflow({
      userId: patient.id,
      consultationId: booking.consultation.id,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });

  it("refuses to revoke after a consultation is completed", async () => {
    const [consultation] = await db
      .insert(consultationsTable)
      .values({
        userId: patient.id,
        doctorId: doctor.id,
        scheduledAt: new Date(),
        reason: validReason,
        status: "completed",
      })
      .returning();
    await db.insert(consultationReportAccessTable).values({
      consultationId: consultation!.id,
      reportId: patientReport.id,
      patientUserId: patient.id,
      doctorId: doctor.id,
      consentGiven: true,
      consentGivenAt: new Date(),
    });

    const result = await OrchestratorService.runRevokeReportAccessWorkflow({
      userId: patient.id,
      consultationId: consultation!.id,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("does not let a different patient revoke someone else's consultation", async () => {
    const consultationId = await bookWithConsent(patientReport.id);
    const result = await OrchestratorService.runRevokeReportAccessWorkflow({
      userId: otherPatient.id,
      consultationId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });
});

describe("Defense-in-depth invariants", () => {
  async function makeConsultation(
    status: "pending" | "confirmed" | "completed" = "pending",
  ): Promise<number> {
    const [consultation] = await db
      .insert(consultationsTable)
      .values({
        userId: patient.id,
        doctorId: doctor.id,
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        reason: validReason,
        status,
      })
      .returning();
    return consultation!.id;
  }

  it("rejects when access.doctorId does not match the consultation's doctor", async () => {
    const consultationId = await makeConsultation();
    await db.insert(consultationReportAccessTable).values({
      consultationId,
      reportId: patientReport.id,
      patientUserId: patient.id,
      doctorId: otherDoctor.id, // drift: wrong doctor
      consentGiven: true,
      consentGivenAt: new Date(),
    });

    const result = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorUser.id,
      consultationId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("rejects when access.patientUserId does not match the consultation's patient", async () => {
    const consultationId = await makeConsultation();
    await db.insert(consultationReportAccessTable).values({
      consultationId,
      reportId: patientReport.id,
      patientUserId: otherPatient.id, // drift: wrong patient
      doctorId: doctor.id,
      consentGiven: true,
      consentGivenAt: new Date(),
    });

    const result = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorUser.id,
      consultationId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("rejects when the shared report belongs to a different user", async () => {
    const consultationId = await makeConsultation();
    await db.insert(consultationReportAccessTable).values({
      consultationId,
      reportId: otherReport.id, // drift: report owned by otherPatient
      patientUserId: patient.id,
      doctorId: doctor.id,
      consentGiven: true,
      consentGivenAt: new Date(),
    });

    const result = await OrchestratorService.runDoctorReportViewWorkflow({
      doctorUserId: doctorUser.id,
      consultationId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });
});

describe("accessIsActive", () => {
  const base = {
    id: 1,
    consultationId: 1,
    reportId: 1,
    patientUserId: 1,
    doctorId: 1,
    consentGiven: true,
    consentGivenAt: new Date(),
    accessExpiresAt: null,
    revokedAt: null,
    createdAt: new Date(),
  };

  it("is active for a consented, non-revoked, pending consultation", () => {
    expect(accessIsActive(base, "pending")).toBe(true);
    expect(accessIsActive(base, "confirmed")).toBe(true);
  });

  it("is inactive once revoked", () => {
    expect(accessIsActive({ ...base, revokedAt: new Date() }, "pending")).toBe(false);
  });

  it("is inactive without consent", () => {
    expect(accessIsActive({ ...base, consentGiven: false }, "pending")).toBe(false);
  });

  it("is inactive for completed or cancelled consultations", () => {
    expect(accessIsActive(base, "completed")).toBe(false);
    expect(accessIsActive(base, "cancelled")).toBe(false);
  });
});

describe("Role guards on provider routes", () => {
  let patientToken: string;
  let doctorToken: string;
  let adminToken: string;
  let pharmacyToken: string;

  beforeAll(() => {
    patientToken = signToken(patient.id, "patient", patient.passwordHash);
    doctorToken = signToken(doctorUser.id, "doctor", doctorUser.passwordHash);
    adminToken = signToken(adminUser.id, "admin", adminUser.passwordHash);
    pharmacyToken = signToken(pharmacyUser.id, "pharmacy", pharmacyUser.passwordHash);
  });

  describe("GET /api/admin/stats", () => {
    it("returns 401 without a token", async () => {
      const res = await request(app).get("/api/admin/stats");
      expect(res.status).toBe(401);
    });
    it("returns 403 for a non-admin caller", async () => {
      const res = await request(app)
        .get("/api/admin/stats")
        .set("Authorization", `Bearer ${patientToken}`);
      expect(res.status).toBe(403);
    });
    it("allows an admin caller", async () => {
      const res = await request(app)
        .get("/api/admin/stats")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
    });
  });

  describe("GET /api/doctor/consultations", () => {
    it("returns 401 without a token", async () => {
      const res = await request(app).get("/api/doctor/consultations");
      expect(res.status).toBe(401);
    });
    it("returns 403 for a non-doctor caller", async () => {
      const res = await request(app)
        .get("/api/doctor/consultations")
        .set("Authorization", `Bearer ${patientToken}`);
      expect(res.status).toBe(403);
    });
    it("allows a doctor caller through the guard", async () => {
      const res = await request(app)
        .get("/api/doctor/consultations")
        .set("Authorization", `Bearer ${doctorToken}`);
      expect(res.status).toBe(200);
    });
  });

  describe("GET /api/pharmacy/me", () => {
    it("returns 401 without a token", async () => {
      const res = await request(app).get("/api/pharmacy/me");
      expect(res.status).toBe(401);
    });
    it("returns 403 for a non-pharmacy caller", async () => {
      const res = await request(app)
        .get("/api/pharmacy/me")
        .set("Authorization", `Bearer ${patientToken}`);
      expect(res.status).toBe(403);
    });
    it("passes the guard for a pharmacy caller (404 when no pharmacy linked)", async () => {
      const res = await request(app)
        .get("/api/pharmacy/me")
        .set("Authorization", `Bearer ${pharmacyToken}`);
      expect(res.status).not.toBe(401);
      expect(res.status).not.toBe(403);
      expect(res.status).toBe(404);
    });
  });
});
