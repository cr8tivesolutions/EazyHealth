import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { db, usersTable, doctorsTable, pool } from "@workspace/db";
import { inArray } from "drizzle-orm";
import app from "../app.js";
import { signToken } from "../lib/auth.js";
import { BookingAgent } from "../agents/booking/BookingAgent.js";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";

/**
 * Locks in the Wave 1 booking-availability rules so a future refactor can't
 * silently let patients book on days a doctor isn't available (or block valid
 * days). Runs against the shared dev Postgres: every fixture uses a unique
 * suffix and is torn down in afterAll. We never touch pre-existing rows.
 */

const suffix = `booktest-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

const createdUserIds: number[] = [];
const createdDoctorIds: number[] = [];

let adminUser: typeof usersTable.$inferSelect;
let patientUser: typeof usersTable.$inferSelect;
let resetTarget: typeof usersTable.$inferSelect;
let availDoctorUser: typeof usersTable.$inferSelect;
let doctorNoProfileUser: typeof usersTable.$inferSelect;

let availDoctor: typeof doctorsTable.$inferSelect;

const validReason = "Need a routine check-up appointment please";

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
  opts: {
    userId?: number | null;
    availableDays?: string[];
    isActive?: boolean;
  } = {},
): Promise<typeof doctorsTable.$inferSelect> {
  const [doc] = await db
    .insert(doctorsTable)
    .values({
      userId: opts.userId ?? null,
      name: `Dr ${label} ${suffix}`,
      specialty: "General",
      bio: "Test fixture doctor",
      isActive: opts.isActive ?? true,
      availableDays: opts.availableDays ?? [],
    })
    .returning();
  createdDoctorIds.push(doc!.id);
  return doc!;
}

function lagosWeekday(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "Africa/Lagos",
  });
}

function utcWeekday(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

/**
 * Returns a future ISO instant that lands on `target` weekday in Africa/Lagos.
 * Uses noon UTC (13:00 Lagos) so the Lagos calendar day is unambiguous.
 */
function futureLagosNoon(target: string): string {
  const base = new Date();
  base.setUTCHours(12, 0, 0, 0);
  for (let i = 1; i <= 14; i++) {
    const candidate = new Date(base.getTime() + i * 86400000);
    if (lagosWeekday(candidate) === target) return candidate.toISOString();
  }
  throw new Error(`no future ${target} found`);
}

/**
 * A future instant at 23:30 UTC, which is 00:30 the *next* day in Lagos
 * (UTC+1). This makes the UTC weekday and the Lagos weekday differ, so a
 * booking check that used the wrong timezone would produce the wrong answer.
 */
function boundaryInstant(): Date {
  const d = new Date();
  d.setUTCHours(23, 30, 0, 0);
  d.setUTCDate(d.getUTCDate() + 2);
  return d;
}

beforeAll(async () => {
  adminUser = await makeUser("admin", "admin");
  patientUser = await makeUser("patient", "patient");
  resetTarget = await makeUser("resettarget", "patient");
  availDoctorUser = await makeUser("availdoctor", "doctor");
  doctorNoProfileUser = await makeUser("noprofiledoctor", "doctor");

  availDoctor = await makeDoctor("avail", {
    userId: availDoctorUser.id,
    availableDays: ["Monday", "Wednesday"],
  });
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  }
  if (createdDoctorIds.length > 0) {
    await db.delete(doctorsTable).where(inArray(doctorsTable.id, createdDoctorIds));
  }
  await pool.end();
});

describe("Admin password reset", () => {
  it("returns 404 for a missing user (workflow)", async () => {
    const result = await OrchestratorService.runAdminPasswordResetWorkflow({
      userId: 999_999_999,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });

  it("returns a temporary password and the updated user (workflow)", async () => {
    const [before] = await db
      .select()
      .from(usersTable)
      .where(inArray(usersTable.id, [resetTarget.id]));

    const result = await OrchestratorService.runAdminPasswordResetWorkflow({
      userId: resetTarget.id,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(typeof result.temporaryPassword).toBe("string");
    expect(result.temporaryPassword.length).toBeGreaterThanOrEqual(6);
    expect(result.user.id).toBe(resetTarget.id);
    // The stored hash must actually change.
    expect(result.user.passwordHash).not.toBe(before!.passwordHash);
  });

  describe("POST /api/admin/users/:id/reset-password", () => {
    it("returns 401 without a token", async () => {
      const res = await request(app).post(
        `/api/admin/users/${resetTarget.id}/reset-password`,
      );
      expect(res.status).toBe(401);
    });

    it("returns 403 for a non-admin caller", async () => {
      const res = await request(app)
        .post(`/api/admin/users/${resetTarget.id}/reset-password`)
        .set("Authorization", `Bearer ${signToken(patientUser.id, "patient", patientUser.passwordHash)}`);
      expect(res.status).toBe(403);
    });

    it("returns 404 for a missing user (admin caller)", async () => {
      const res = await request(app)
        .post(`/api/admin/users/999999999/reset-password`)
        .set("Authorization", `Bearer ${signToken(adminUser.id, "admin", adminUser.passwordHash)}`);
      expect(res.status).toBe(404);
    });

    it("returns temporaryPassword and user shape for an admin caller", async () => {
      const res = await request(app)
        .post(`/api/admin/users/${resetTarget.id}/reset-password`)
        .set("Authorization", `Bearer ${signToken(adminUser.id, "admin", adminUser.passwordHash)}`);
      expect(res.status).toBe(200);
      expect(typeof res.body.temporaryPassword).toBe("string");
      expect(res.body.temporaryPassword.length).toBeGreaterThanOrEqual(6);
      expect(res.body.user).toMatchObject({
        id: resetTarget.id,
        email: resetTarget.email,
        role: resetTarget.role,
      });
      // The plaintext hash must never leak in the response.
      expect(res.body.user).not.toHaveProperty("passwordHash");
    });
  });
});

describe("Doctor availability normalization", () => {
  it("rejects an invalid weekday", async () => {
    const result = await OrchestratorService.runDoctorAvailabilityUpdateWorkflow({
      doctorUserId: availDoctorUser.id,
      availableDays: ["Monday", "Funday"],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("de-duplicates repeated weekdays", async () => {
    const result = await OrchestratorService.runDoctorAvailabilityUpdateWorkflow({
      doctorUserId: availDoctorUser.id,
      availableDays: ["Monday", "Monday", "Tuesday", "Tuesday"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.doctor.availableDays).toEqual(["Monday", "Tuesday"]);
    }
  });

  it("stores weekdays in canonical Monday-first order", async () => {
    const result = await OrchestratorService.runDoctorAvailabilityUpdateWorkflow({
      doctorUserId: availDoctorUser.id,
      availableDays: ["Saturday", "Wednesday", "Monday", "Friday"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.doctor.availableDays).toEqual([
        "Monday",
        "Wednesday",
        "Friday",
        "Saturday",
      ]);
    }
  });

  it("accepts an empty list (clears all restrictions)", async () => {
    const result = await OrchestratorService.runDoctorAvailabilityUpdateWorkflow({
      doctorUserId: availDoctorUser.id,
      availableDays: [],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.doctor.availableDays).toEqual([]);
  });

  it("returns 403 for a doctor-role user with no doctor profile", async () => {
    const result = await OrchestratorService.runDoctorAvailabilityUpdateWorkflow({
      doctorUserId: doctorNoProfileUser.id,
      availableDays: ["Monday"],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });
});

describe("Booking weekday enforcement", () => {
  it("allows any weekday when availableDays is empty (no restriction)", async () => {
    const openDoctor = await makeDoctor("open", { availableDays: [] });
    // Try every weekday within the next week — all must be bookable.
    for (const day of [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ]) {
      const result = await BookingAgent.run({
        doctorId: openDoctor.id,
        scheduledAt: futureLagosNoon(day),
        reason: validReason,
      });
      expect(result.ok).toBe(true);
    }
  });

  it("allows booking on a day the doctor is available", async () => {
    const doctor = await makeDoctor("mon", { availableDays: ["Monday"] });
    const result = await BookingAgent.run({
      doctorId: doctor.id,
      scheduledAt: futureLagosNoon("Monday"),
      reason: validReason,
    });
    expect(result.ok).toBe(true);
  });

  it("blocks booking on a day the doctor is not available", async () => {
    const doctor = await makeDoctor("mononly", { availableDays: ["Monday"] });
    const result = await BookingAgent.run({
      doctorId: doctor.id,
      scheduledAt: futureLagosNoon("Wednesday"),
      reason: validReason,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("derives the weekday in Africa/Lagos, not UTC", async () => {
    const instant = boundaryInstant();
    const lagosDay = lagosWeekday(instant);
    const utcDay = utcWeekday(instant);
    // Sanity: the boundary instant must straddle midnight so the two differ.
    expect(lagosDay).not.toBe(utcDay);

    // Available on the Lagos weekday -> booking succeeds (would fail if UTC).
    const lagosDoctor = await makeDoctor("lagos", { availableDays: [lagosDay] });
    const lagosResult = await BookingAgent.run({
      doctorId: lagosDoctor.id,
      scheduledAt: instant.toISOString(),
      reason: validReason,
    });
    expect(lagosResult.ok).toBe(true);

    // Available only on the UTC weekday -> booking is blocked.
    const utcDoctor = await makeDoctor("utc", { availableDays: [utcDay] });
    const utcResult = await BookingAgent.run({
      doctorId: utcDoctor.id,
      scheduledAt: instant.toISOString(),
      reason: validReason,
    });
    expect(utcResult.ok).toBe(false);
    if (!utcResult.ok) expect(utcResult.status).toBe(400);
  });
});
