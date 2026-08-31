import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { db, pool, usersTable, doctorsTable, reportsTable, remindersTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import app from "../app.js";
import { signToken, verifyToken } from "../lib/auth.js";
import { requireSessionSecret } from "../lib/session-secret.js";
import { toReminderDate } from "../agents/reminder/ReminderAgent.js";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";

const suffix = `safetytest-${randomUUID()}`;
const userIds: number[] = [];
const doctorIds: number[] = [];
let patient: number;
let doctorUser: number;
let admin: number;
let reportId: number;
let consultationId: number;
const simulatedAnalysis = { summary: "FICTIONAL LEGACY FINDINGS - NOT MEDICAL ADVICE", riskLevel: "high", findings: ["simulated"], recommendations: ["simulated"], disclaimer: "test fixture" };

async function makeUser(role: "patient" | "doctor" | "admin") {
  const [user] = await db.insert(usersTable).values({ name: `Fictional ${suffix}`, email: `${role}-${suffix}@example.test`, role, passwordHash: "not-a-real-password-hash" }).returning();
  userIds.push(user!.id);
  return user!.id;
}
const bearer = (id: number, role = "patient") => `Bearer ${signToken(id, role, "not-a-real-password-hash")}`;
const validReminder = { medicationName: "FICTIONAL TEST SCHEDULE", dosage: "test only", frequency: "once_daily", reminderTime: "08:00", startDate: "2028-02-01", endDate: "2028-02-29" };

beforeAll(async () => {
  const target = new URL(process.env.DATABASE_URL!);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) throw new Error("Safety tests require a local development database");
  patient = await makeUser("patient");
  doctorUser = await makeUser("doctor");
  admin = await makeUser("admin");
  const [doctor] = await db.insert(doctorsTable).values({ userId: doctorUser, name: `FICTIONAL ${suffix}`, specialty: "Test", bio: "Temporary test fixture, not a real provider" }).returning();
  doctorIds.push(doctor!.id);
  const [report] = await db.insert(reportsTable).values({ userId: patient, title: `LEGACY FICTIONAL ${suffix}`, reportType: "other", fileUrl: "mock-url.pdf", analysisResult: simulatedAnalysis }).returning();
  reportId = report!.id;
  const booking = await OrchestratorService.runConsultationBookingWorkflow({ userId: patient, doctorId: doctor!.id, scheduledAt: new Date(Date.now() + 86400000).toISOString(), reason: "FICTIONAL TEST BOOKING ONLY", reportId, shareReportConsent: true });
  if (!booking.ok) throw new Error("Fictional booking fixture failed");
  consultationId = booking.consultation.id;
});

afterAll(async () => {
  try {
    if (userIds.length) await db.delete(usersTable).where(inArray(usersTable.id, userIds));
    if (doctorIds.length) await db.delete(doctorsTable).where(inArray(doctorsTable.id, doctorIds));
  } finally { await pool.end(); }
});

describe("Private signing key and session validation", () => {
  it.each([undefined, "", " ", "eazyhealth-secret-key", "short"])("rejects an absent or weak key (%s)", value => {
    expect(() => requireSessionSecret(value)).toThrow("SESSION_SECRET");
  });
  it("accepts a random private key", () => {
    const key = randomBytes(32).toString("hex");
    expect(requireSessionSecret(key)).toBe(key);
  });
  it("accepts a correctly signed session", () => {
    expect(verifyToken(signToken(patient, "patient", "not-a-real-password-hash"))).toMatchObject({ userId: patient, role: "patient" });
  });
  it("rejects tokens signed using the previously published default", async () => {
    const old = jwt.sign({ userId: patient, role: "patient" }, "eazyhealth-secret-key");
    expect(verifyToken(old)).toBeNull();
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${old}`).expect(401);
  });
  it("does not validate new tokens with the previous default", () => {
    expect(() => jwt.verify(signToken(patient, "patient", "not-a-real-password-hash"), "eazyhealth-secret-key")).toThrow();
  });
  it.each([{ userId: "1", role: "patient" }, { userId: -1, role: "patient" }, { userId: 1.5, role: "patient" }, { userId: 1, role: null }])("rejects malformed claims %j", payload => {
    expect(verifyToken(jwt.sign(payload, process.env.SESSION_SECRET!))).toBeNull();
  });
  it("rejects other signing algorithms", () => {
    expect(verifyToken(jwt.sign({ userId: patient, role: "patient" }, process.env.SESSION_SECRET!, { algorithm: "HS384" }))).toBeNull();
  });
  it("uses the current database role, not the token role", async () => {
    await request(app).get("/api/admin/stats").set("Authorization", bearer(patient, "admin")).expect(403);
  });
});

describe("Report simulation cannot be presented as real analysis", () => {
  it("rejects new report submissions without creating a record", async () => {
    const before = await db.select().from(reportsTable).where(eq(reportsTable.userId, patient));
    const response = await request(app).post("/api/reports").set("Authorization", bearer(patient)).send({ title: "FICTIONAL TEST REPORT", reportType: "other", fileUrl: "mock-url.pdf", fileType: "application/pdf" }).expect(503);
    expect(response.body.error).toContain("unavailable");
    const after = await db.select().from(reportsTable).where(eq(reportsTable.userId, patient));
    expect(after).toEqual(before);
  });
  it.each(["patient-list", "patient-detail", "doctor", "admin-list", "admin-stats"])("hides legacy simulation in %s responses", async role => {
    const path = role === "patient-list" ? "/api/reports" : role === "patient-detail" ? `/api/reports/${reportId}` : role === "doctor" ? `/api/doctor/consultations/${consultationId}/report` : role === "admin-list" ? "/api/admin/reports" : "/api/admin/stats";
    const id = role === "doctor" ? doctorUser : role.startsWith("admin") ? admin : patient;
    const response = await request(app).get(path).set("Authorization", bearer(id)).expect(200);
    const record = role === "admin-stats" ? response.body.recentReports.find((r: { id: number }) => r.id === reportId) : Array.isArray(response.body) ? response.body.find((r: { id: number }) => r.id === reportId) : response.body;
    expect(record.id).toBe(reportId);
    expect(record.analysisResult).toBeNull();
    expect(record.fileUrl).toBeNull();
    expect(JSON.stringify(response.body)).not.toContain(simulatedAnalysis.summary);
  });
  it("preserves historical data without exposing it", async () => {
    const [record] = await db.select().from(reportsTable).where(eq(reportsTable.id, reportId));
    expect(record!.analysisResult).toEqual(simulatedAnalysis);
  });
});

describe("Calendar and reminder update regressions", () => {
  it.each(["2027-02-30", "2027-02-29", "2028-04-31", "2028-13-01", "0000-01-01", "tomorrow", "2028-02-01T12:00:00Z"])("rejects invalid calendar date %s", date => {
    expect(toReminderDate(date)).toBeNull();
  });
  it("accepts a real leap day", () => expect(toReminderDate("2028-02-29")).toBe("2028-02-29"));
  it.each(["2027-02-30", "2027-02-29", null, ""])("rejects invalid raw create dates before coercion (%s)", async startDate => {
    await request(app).post("/api/reminders").set("Authorization", bearer(patient)).send({ ...validReminder, startDate }).expect(400);
  });
  it.each([{ reminderTime: "25:99" }, { reminderTime: "24:00" }, { medicationName: "   " }, { dosage: "   " }, { frequency: "invalid" }, { startDate: "2028-02-30" }, { endDate: "2027-02-29" }, { startDate: "2028-03-01" }, { endDate: "2028-01-01" }])("rejects invalid updates without changing stored data (%j)", async update => {
    const created = await request(app).post("/api/reminders").set("Authorization", bearer(patient)).send(validReminder).expect(201);
    const [before] = await db.select().from(remindersTable).where(eq(remindersTable.id, created.body.id));
    await request(app).put(`/api/reminders/${created.body.id}`).set("Authorization", bearer(patient)).send(update).expect(400);
    const [after] = await db.select().from(remindersTable).where(eq(remindersTable.id, created.body.id));
    expect(after).toEqual(before);
  });
  it("still permits valid edits, pause/resume, and clearing an end date", async () => {
    const created = await request(app).post("/api/reminders").set("Authorization", bearer(patient)).send(validReminder).expect(201);
    const path = `/api/reminders/${created.body.id}`;
    const edited = await request(app).put(path).set("Authorization", bearer(patient)).send({ reminderTime: "09:30", isActive: false }).expect(200);
    expect(edited.body.reminderTime).toBe("09:30");
    expect(edited.body.isActive).toBe(false);
    const resumed = await request(app).put(path).set("Authorization", bearer(patient)).send({ isActive: true, endDate: null }).expect(200);
    expect(resumed.body.isActive).toBe(true);
    expect(resumed.body.endDate).toBeNull();
  });
});
