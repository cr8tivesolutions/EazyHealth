import { db, doctorsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type BookingInput = {
  doctorId: number;
  scheduledAt: string;
  durationMinutes?: number | null;
  reason: string;
};

export type BookingResult =
  | {
      ok: true;
      normalized: {
        doctorId: number;
        scheduledAt: Date;
        durationMinutes: number;
        reason: string;
      };
      doctor: typeof doctorsTable.$inferSelect;
    }
  | { ok: false; reason: string; status: number };

export class BookingAgent {
  static async run(input: BookingInput): Promise<BookingResult> {
    const reason = input.reason?.trim();
    if (!reason || reason.length < 10) {
      return {
        ok: false,
        reason: "Please describe the reason in at least 10 characters",
        status: 400,
      };
    }

    const scheduled = new Date(input.scheduledAt);
    if (isNaN(scheduled.getTime()) || scheduled.getTime() < Date.now()) {
      return { ok: false, reason: "Scheduled time must be in the future", status: 400 };
    }

    const [doctor] = await db
      .select()
      .from(doctorsTable)
      .where(eq(doctorsTable.id, input.doctorId))
      .limit(1);

    if (!doctor || !doctor.isActive) {
      return { ok: false, reason: "Doctor not available", status: 404 };
    }

    // Enforce the doctor's available weekdays. We derive the weekday in the
    // app's target timezone (Nigeria / WAT) so the check is deterministic
    // regardless of the server's local timezone. Doctors with no availability
    // configured are treated as available on any day (no restriction).
    const availableDays = doctor.availableDays ?? [];
    if (availableDays.length > 0) {
      const weekday = scheduled.toLocaleDateString("en-US", {
        weekday: "long",
        timeZone: "Africa/Lagos",
      });
      if (!availableDays.includes(weekday)) {
        return {
          ok: false,
          reason: `${doctor.name} is not available on ${weekday}. Available days: ${availableDays.join(", ")}.`,
          status: 400,
        };
      }
    }

    return {
      ok: true,
      normalized: {
        doctorId: input.doctorId,
        scheduledAt: scheduled,
        durationMinutes: input.durationMinutes ?? 30,
        reason,
      },
      doctor,
    };
  }
}
