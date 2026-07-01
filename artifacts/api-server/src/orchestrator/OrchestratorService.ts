import {
  db,
  reportsTable,
  remindersTable,
  consultationsTable,
  doctorsTable,
  pharmaciesTable,
  usersTable,
  consultationReportAccessTable,
  notificationsTable,
  pharmacyRequestsTable,
  passwordResetTokensTable,
} from "@workspace/db";
import { eq, and, desc, inArray, gt, isNull } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { ConsentAgent } from "../agents/consent/ConsentAgent.js";
import {
  ProviderAgent,
  type DoctorFields,
  type PharmacyFields,
} from "../agents/provider/ProviderAgent.js";
import { IntakeAgent } from "../agents/intake/IntakeAgent.js";
import { ReportReviewAgent } from "../agents/report-review/ReportReviewAgent.js";
import { TriageAgent, type TriageDecision } from "../agents/triage/TriageAgent.js";
import { MedicationAgent } from "../agents/medication/MedicationAgent.js";
import {
  PharmacyLocatorAgent,
  type Pharmacy,
} from "../agents/pharmacy-locator/PharmacyLocatorAgent.js";
import { BookingAgent } from "../agents/booking/BookingAgent.js";
import { PharmacyRequestAgent } from "../agents/pharmacyRequest/PharmacyRequestAgent.js";
import { ReminderAgent } from "../agents/reminder/ReminderAgent.js";
import {
  EscalationAgent,
  type EscalationDecision,
} from "../agents/escalation/EscalationAgent.js";
import {
  NotificationAgent,
  type NotificationType,
} from "../agents/notification/NotificationAgent.js";
import { PasswordResetAgent } from "../agents/passwordReset/PasswordResetAgent.js";
import { sendEmail } from "../lib/email.js";
import { logger } from "../lib/logger.js";

export type WorkflowError = { ok: false; reason: string; status: number };

/** Canonical weekday names (Monday-first) used for doctor availability. */
export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/**
 * Generates a short, human-friendly temporary password (12 chars) drawn from an
 * unambiguous alphabet (no 0/O/1/l/I). Comfortably satisfies the 6-char minimum.
 */
function generateTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 12; i++) {
    result += alphabet[randomInt(alphabet.length)];
  }
  return result;
}

export type ReportUploadInput = {
  userId: number;
  title: string;
  reportType: string;
  fileUrl?: string | null;
  fileType?: string | null;
  notes?: string | null;
};

export type ReportUploadOutput = {
  ok: true;
  report: typeof reportsTable.$inferSelect;
  triage: TriageDecision;
  escalation: EscalationDecision;
};

export type PharmacySearchInput = { city?: string; search?: string };
export type PharmacySearchOutput = { ok: true; pharmacies: Pharmacy[] };

export type ReminderCreateInput = {
  userId: number;
  medicationName: string;
  dosage: string;
  frequency: string;
  reminderTime: string;
  startDate: string | Date;
  endDate?: string | Date | null;
  notes?: string | null;
};

export type ReminderCreateOutput = {
  ok: true;
  reminder: typeof remindersTable.$inferSelect;
  warnings: string[];
};

export type ConsultationBookingInput = {
  userId: number;
  doctorId: number;
  scheduledAt: string | Date;
  durationMinutes?: number | null;
  reason: string;
  reportId?: number | null;
  shareReportConsent?: boolean;
};

export type ConsultationBookingOutput = {
  ok: true;
  consultation: typeof consultationsTable.$inferSelect;
  doctor: typeof doctorsTable.$inferSelect;
  sharedReportId: number | null;
};

/**
 * OrchestratorService is the single entry point for all backend workflows.
 *
 * Routes must NOT contain business logic. They validate the request, hand it
 * to the orchestrator, and return whatever the orchestrator produces.
 *
 * The orchestrator decides which agents to call and in what order, then
 * persists state when needed and returns a structured response.
 */
export class OrchestratorService {
  /**
   * Report upload workflow:
   *   IntakeAgent -> ReportReviewAgent -> TriageAgent -> EscalationAgent -> persist
   */
  static async runReportUploadWorkflow(
    input: ReportUploadInput,
  ): Promise<ReportUploadOutput | WorkflowError> {
    logger.info({ userId: input.userId, reportType: input.reportType }, "orchestrator:report-upload start");

    const intake = await IntakeAgent.run(input);
    if (!intake.ok) return intake;

    const review = await ReportReviewAgent.run({ reportType: intake.normalized.reportType });
    if (!review.ok) return review;

    const triage = await TriageAgent.run({ analysis: review.analysis });
    if (!triage.ok) return triage;

    const escalation = await EscalationAgent.run({
      triage: triage.triage,
      reportTitle: intake.normalized.title,
    });
    if (!escalation.ok) return escalation;

    const [report] = await db
      .insert(reportsTable)
      .values({
        userId: intake.normalized.userId,
        title: intake.normalized.title,
        reportType: intake.normalized.reportType,
        fileUrl: intake.normalized.fileUrl,
        fileType: intake.normalized.fileType,
        notes: intake.normalized.notes,
        analysisResult: review.analysis,
      })
      .returning();

    if (!report) {
      return { ok: false, reason: "Failed to persist report", status: 500 };
    }

    logger.info(
      { reportId: report.id, riskLevel: triage.triage.riskLevel, escalated: escalation.escalation.escalated },
      "orchestrator:report-upload done",
    );

    return {
      ok: true,
      report,
      triage: triage.triage,
      escalation: escalation.escalation,
    };
  }

  /**
   * Pharmacy search workflow: PharmacyLocatorAgent.
   */
  static async runPharmacySearchWorkflow(
    input: PharmacySearchInput,
  ): Promise<PharmacySearchOutput | WorkflowError> {
    const result = await PharmacyLocatorAgent.run(input);
    if (!result.ok) return result;
    return { ok: true, pharmacies: result.pharmacies };
  }

  /**
   * Medication reminder creation workflow: MedicationAgent -> ReminderAgent -> persist.
   */
  static async runReminderCreateWorkflow(
    input: ReminderCreateInput,
  ): Promise<ReminderCreateOutput | WorkflowError> {
    const med = await MedicationAgent.run({
      medicationName: input.medicationName,
      dosage: input.dosage,
      frequency: input.frequency,
      reminderTime: input.reminderTime,
    });
    if (!med.ok) return med;

    const rem = await ReminderAgent.run({
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      notes: input.notes ?? null,
    });
    if (!rem.ok) return rem;

    const [reminder] = await db
      .insert(remindersTable)
      .values({
        userId: input.userId,
        medicationName: med.normalized.medicationName,
        dosage: med.normalized.dosage,
        frequency: med.normalized.frequency,
        reminderTime: med.normalized.reminderTime,
        startDate: rem.normalized.startDate,
        endDate: rem.normalized.endDate,
        notes: rem.normalized.notes,
        isActive: rem.normalized.isActive,
      })
      .returning();

    if (!reminder) {
      return { ok: false, reason: "Failed to persist reminder", status: 500 };
    }

    return { ok: true, reminder, warnings: med.warnings };
  }

  /**
   * Consultation booking workflow: BookingAgent -> persist.
   */
  static async runConsultationBookingWorkflow(
    input: ConsultationBookingInput,
  ): Promise<ConsultationBookingOutput | WorkflowError> {
    const scheduledAtString =
      input.scheduledAt instanceof Date
        ? input.scheduledAt.toISOString()
        : input.scheduledAt;

    const booking = await BookingAgent.run({
      doctorId: input.doctorId,
      scheduledAt: scheduledAtString,
      durationMinutes: input.durationMinutes ?? null,
      reason: input.reason,
    });
    if (!booking.ok) return booking;

    let sharedReportId: number | null = null;
    if (input.reportId !== undefined && input.reportId !== null) {
      const consent = await ConsentAgent.run({
        patientUserId: input.userId,
        reportId: input.reportId,
        shareReportConsent: input.shareReportConsent ?? false,
      });
      if (!consent.ok) return consent;
      sharedReportId = consent.normalized.reportId;
    }

    const [consultation] = await db
      .insert(consultationsTable)
      .values({
        userId: input.userId,
        doctorId: booking.normalized.doctorId,
        scheduledAt: booking.normalized.scheduledAt,
        durationMinutes: booking.normalized.durationMinutes,
        reason: booking.normalized.reason,
        status: "pending",
      })
      .returning();

    if (!consultation) {
      return { ok: false, reason: "Failed to persist consultation", status: 500 };
    }

    if (sharedReportId !== null) {
      await db.insert(consultationReportAccessTable).values({
        consultationId: consultation.id,
        reportId: sharedReportId,
        patientUserId: input.userId,
        doctorId: booking.normalized.doctorId,
        consentGiven: true,
        consentGivenAt: new Date(),
      });
    }

    // Notify the provider (only doctors with a linked login account can sign in
    // to the dashboard, so notifications are keyed to that user).
    const doctorUserId = booking.doctor.userId;
    if (doctorUserId !== null) {
      const [patient] = await db
        .select({ name: usersTable.name })
        .from(usersTable)
        .where(eq(usersTable.id, input.userId))
        .limit(1);
      const patientName = patient?.name ?? null;

      await OrchestratorService.createNotification({
        recipientUserId: doctorUserId,
        type: "consultation_booked",
        consultationId: consultation.id,
        patientName,
      });

      if (sharedReportId !== null) {
        await OrchestratorService.createNotification({
          recipientUserId: doctorUserId,
          type: "report_shared",
          consultationId: consultation.id,
          reportId: sharedReportId,
          patientName,
        });
      }
    }

    return { ok: true, consultation, doctor: booking.doctor, sharedReportId };
  }

  /**
   * Patient revokes a previously shared report for a consultation. Allowed only
   * while the consultation has not been completed.
   */
  static async runRevokeReportAccessWorkflow(input: {
    userId: number;
    consultationId: number;
  }): Promise<
    | { ok: true; consultation: typeof consultationsTable.$inferSelect }
    | WorkflowError
  > {
    const [consultation] = await db
      .select()
      .from(consultationsTable)
      .where(eq(consultationsTable.id, input.consultationId))
      .limit(1);

    if (!consultation || consultation.userId !== input.userId) {
      return { ok: false, reason: "Consultation not found", status: 404 };
    }

    if (consultation.status === "completed") {
      return { ok: false, reason: "Cannot revoke after a consultation is completed", status: 400 };
    }

    const result = await db
      .update(consultationReportAccessTable)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(consultationReportAccessTable.consultationId, input.consultationId),
          eq(consultationReportAccessTable.patientUserId, input.userId),
        ),
      )
      .returning();

    if (result.length === 0) {
      return { ok: false, reason: "No shared report to revoke", status: 404 };
    }

    return { ok: true, consultation };
  }

  /**
   * Doctor updates the status / meeting link of a consultation assigned to them.
   */
  static async runDoctorConsultationUpdateWorkflow(input: {
    doctorUserId: number;
    consultationId: number;
    status?: string;
    meetingLink?: string | null;
  }): Promise<
    | { ok: true; consultation: typeof consultationsTable.$inferSelect; doctor: typeof doctorsTable.$inferSelect }
    | WorkflowError
  > {
    const doctor = await OrchestratorService.resolveDoctorForUser(input.doctorUserId);
    if (!doctor) return { ok: false, reason: "No doctor profile linked to this account", status: 403 };

    const [consultation] = await db
      .select()
      .from(consultationsTable)
      .where(eq(consultationsTable.id, input.consultationId))
      .limit(1);

    if (!consultation || consultation.doctorId !== doctor.id) {
      return { ok: false, reason: "Consultation not found", status: 404 };
    }

    const updates: Partial<typeof consultationsTable.$inferInsert> = {};
    if (input.status !== undefined) {
      updates.status = input.status as typeof consultationsTable.$inferInsert["status"];
    }
    if (input.meetingLink !== undefined) {
      if (input.meetingLink === null || input.meetingLink === "") {
        updates.meetingLink = null;
      } else {
        try {
          const url = new URL(input.meetingLink);
          if (url.protocol !== "https:") {
            return { ok: false, reason: "Meeting link must use https://", status: 400 };
          }
          updates.meetingLink = url.toString();
        } catch {
          return { ok: false, reason: "Meeting link must be a valid URL", status: 400 };
        }
      }
    }

    const [updated] = await db
      .update(consultationsTable)
      .set(updates)
      .where(eq(consultationsTable.id, input.consultationId))
      .returning();

    if (!updated) return { ok: false, reason: "Failed to update consultation", status: 500 };

    await OrchestratorService.notifyPatientOfConsultationChange(consultation, updated, doctor.name);

    return { ok: true, consultation: updated, doctor };
  }

  /**
   * Admin updates the status, meeting link, and/or admin notes of any
   * consultation. Mirrors the doctor update workflow and notifies the patient of
   * status / meeting-link changes.
   */
  static async runAdminConsultationUpdateWorkflow(input: {
    consultationId: number;
    status?: string;
    meetingLink?: string | null;
    adminNotes?: string | null;
  }): Promise<
    | {
        ok: true;
        consultation: typeof consultationsTable.$inferSelect;
        doctor: typeof doctorsTable.$inferSelect | null;
        patient: { name: string; email: string } | null;
      }
    | WorkflowError
  > {
    const [consultation] = await db
      .select()
      .from(consultationsTable)
      .where(eq(consultationsTable.id, input.consultationId))
      .limit(1);

    if (!consultation) {
      return { ok: false, reason: "Consultation not found", status: 404 };
    }

    const updates: Partial<typeof consultationsTable.$inferInsert> = {};
    if (input.status !== undefined) {
      updates.status = input.status as typeof consultationsTable.$inferInsert["status"];
    }
    if (input.meetingLink !== undefined) {
      if (input.meetingLink === null || input.meetingLink === "") {
        updates.meetingLink = null;
      } else {
        try {
          const url = new URL(input.meetingLink);
          if (url.protocol !== "https:") {
            return { ok: false, reason: "Meeting link must use https://", status: 400 };
          }
          updates.meetingLink = url.toString();
        } catch {
          return { ok: false, reason: "Meeting link must be a valid URL", status: 400 };
        }
      }
    }
    if (input.adminNotes !== undefined) updates.adminNotes = input.adminNotes;

    const [updated] = await db
      .update(consultationsTable)
      .set(updates)
      .where(eq(consultationsTable.id, input.consultationId))
      .returning();

    if (!updated) return { ok: false, reason: "Failed to update consultation", status: 500 };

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

    await OrchestratorService.notifyPatientOfConsultationChange(
      consultation,
      updated,
      doctor?.name ?? null,
    );

    return {
      ok: true,
      consultation: updated,
      doctor: doctor ?? null,
      patient: patient ? { name: patient.name, email: patient.email } : null,
    };
  }

  /**
   * Emits patient-facing notifications when a consultation's status or meeting
   * link actually changes. Only real transitions produce a notification, so
   * re-saving the same values is silent. Never throws — notification failures
   * must not block the update itself.
   */
  private static async notifyPatientOfConsultationChange(
    before: typeof consultationsTable.$inferSelect,
    after: typeof consultationsTable.$inferSelect,
    doctorName: string | null,
  ): Promise<void> {
    const statusChanged = before.status !== after.status;
    if (statusChanged) {
      const statusType: Partial<Record<string, NotificationType>> = {
        confirmed: "consultation_confirmed",
        completed: "consultation_completed",
        cancelled: "consultation_cancelled",
      };
      const type = statusType[after.status];
      if (type) {
        await OrchestratorService.createNotification({
          recipientUserId: after.userId,
          type,
          consultationId: after.id,
          doctorName,
        });
      }
    }

    const linkAdded =
      after.meetingLink !== null &&
      after.meetingLink !== "" &&
      after.meetingLink !== before.meetingLink;
    if (linkAdded) {
      await OrchestratorService.createNotification({
        recipientUserId: after.userId,
        type: "meeting_link_set",
        consultationId: after.id,
        doctorName,
      });
    }
  }

  /**
   * Doctor views the report a patient shared for a consultation, gated on an
   * active (consented, not revoked) access record for an upcoming consultation.
   */
  static async runDoctorReportViewWorkflow(input: {
    doctorUserId: number;
    consultationId: number;
  }): Promise<
    | { ok: true; report: typeof reportsTable.$inferSelect }
    | WorkflowError
  > {
    const doctor = await OrchestratorService.resolveDoctorForUser(input.doctorUserId);
    if (!doctor) return { ok: false, reason: "No doctor profile linked to this account", status: 403 };

    const [consultation] = await db
      .select()
      .from(consultationsTable)
      .where(eq(consultationsTable.id, input.consultationId))
      .limit(1);

    if (!consultation || consultation.doctorId !== doctor.id) {
      return { ok: false, reason: "Consultation not found", status: 404 };
    }

    const [access] = await db
      .select()
      .from(consultationReportAccessTable)
      .where(eq(consultationReportAccessTable.consultationId, input.consultationId))
      .orderBy(desc(consultationReportAccessTable.createdAt))
      .limit(1);

    if (!access || !accessIsActive(access, consultation.status)) {
      return { ok: false, reason: "No active consent to view this report", status: 403 };
    }

    // Defense-in-depth: the access row must be consistent with the consultation
    // it belongs to (guards against data drift creating cross-party access).
    if (
      access.doctorId !== consultation.doctorId ||
      access.patientUserId !== consultation.userId
    ) {
      return { ok: false, reason: "No active consent to view this report", status: 403 };
    }

    const [report] = await db
      .select()
      .from(reportsTable)
      .where(eq(reportsTable.id, access.reportId))
      .limit(1);

    if (!report) return { ok: false, reason: "Report not found", status: 404 };

    // The shared report must belong to the consultation's patient.
    if (report.userId !== consultation.userId) {
      return { ok: false, reason: "No active consent to view this report", status: 403 };
    }

    return { ok: true, report };
  }

  /**
   * Admin changes a user's role.
   */
  static async runUserRoleChangeWorkflow(input: {
    userId: number;
    role: string;
  }): Promise<
    | { ok: true; user: typeof usersTable.$inferSelect }
    | WorkflowError
  > {
    const [user] = await db
      .update(usersTable)
      .set({ role: input.role as typeof usersTable.$inferInsert["role"] })
      .where(eq(usersTable.id, input.userId))
      .returning();

    if (!user) return { ok: false, reason: "User not found", status: 404 };
    return { ok: true, user };
  }

  /**
   * Admin resets a user's password to a generated temporary one. Uses the same
   * bcrypt hashing as registration. Returns the plaintext temporary password so
   * the admin can hand it to the user (no email is sent).
   */
  static async runAdminPasswordResetWorkflow(input: {
    userId: number;
  }): Promise<
    | { ok: true; temporaryPassword: string; user: typeof usersTable.$inferSelect }
    | WorkflowError
  > {
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    const [user] = await db
      .update(usersTable)
      .set({ passwordHash })
      .where(eq(usersTable.id, input.userId))
      .returning();

    if (!user) return { ok: false, reason: "User not found", status: 404 };
    return { ok: true, temporaryPassword, user };
  }

  /**
   * Doctor reads their own profile (linked by login user).
   */
  static async runDoctorProfileWorkflow(input: {
    doctorUserId: number;
  }): Promise<
    | { ok: true; doctor: typeof doctorsTable.$inferSelect }
    | WorkflowError
  > {
    const doctor = await OrchestratorService.resolveDoctorForUser(input.doctorUserId);
    if (!doctor) return { ok: false, reason: "No doctor profile linked to this account", status: 403 };
    return { ok: true, doctor };
  }

  /**
   * Doctor updates their own available weekdays.
   */
  static async runDoctorAvailabilityUpdateWorkflow(input: {
    doctorUserId: number;
    availableDays: string[];
  }): Promise<
    | { ok: true; doctor: typeof doctorsTable.$inferSelect }
    | WorkflowError
  > {
    const doctor = await OrchestratorService.resolveDoctorForUser(input.doctorUserId);
    if (!doctor) return { ok: false, reason: "No doctor profile linked to this account", status: 403 };

    const allowed = WEEKDAYS as readonly string[];
    const invalid = input.availableDays.filter((d) => !allowed.includes(d));
    if (invalid.length > 0) {
      return { ok: false, reason: `Invalid weekday(s): ${invalid.join(", ")}`, status: 400 };
    }

    // De-duplicate and order canonically (Monday-first) for stable storage.
    const availableDays = allowed.filter((d) => input.availableDays.includes(d));

    const [updated] = await db
      .update(doctorsTable)
      .set({ availableDays })
      .where(eq(doctorsTable.id, doctor.id))
      .returning();

    if (!updated) return { ok: false, reason: "Failed to update availability", status: 500 };
    return { ok: true, doctor: updated };
  }

  /**
   * Admin creates or updates a doctor record (optionally assigning a login user).
   */
  static async runDoctorUpsertWorkflow(input: {
    mode: "create" | "update";
    doctorId?: number;
    fields: DoctorFields;
  }): Promise<
    | { ok: true; doctor: typeof doctorsTable.$inferSelect }
    | WorkflowError
  > {
    const validated = await ProviderAgent.run({
      kind: "doctor",
      mode: input.mode,
      fields: input.fields,
    });
    if (!validated.ok) return validated;
    const fields = validated.normalized as DoctorFields;

    if (input.mode === "create") {
      const [doctor] = await db
        .insert(doctorsTable)
        .values({
          name: fields.name!,
          specialty: fields.specialty!,
          bio: fields.bio!,
          photoUrl: fields.photoUrl ?? null,
          yearsExperience: fields.yearsExperience ?? 0,
          consultationFee: fields.consultationFee ?? 0,
          languages: fields.languages ?? [],
          availableDays: fields.availableDays ?? [],
          userId: fields.userId ?? null,
          isActive: fields.isActive ?? true,
        })
        .returning();
      if (!doctor) return { ok: false, reason: "Failed to create doctor", status: 500 };
      return { ok: true, doctor };
    }

    const updates: Partial<typeof doctorsTable.$inferInsert> = {};
    if (fields.name !== undefined) updates.name = fields.name;
    if (fields.specialty !== undefined) updates.specialty = fields.specialty;
    if (fields.bio !== undefined) updates.bio = fields.bio;
    if (fields.photoUrl !== undefined) updates.photoUrl = fields.photoUrl;
    if (fields.yearsExperience !== undefined) updates.yearsExperience = fields.yearsExperience;
    if (fields.consultationFee !== undefined) updates.consultationFee = fields.consultationFee;
    if (fields.languages !== undefined) updates.languages = fields.languages;
    if (fields.availableDays !== undefined) updates.availableDays = fields.availableDays;
    if (fields.userId !== undefined) updates.userId = fields.userId;
    if (fields.isActive !== undefined) updates.isActive = fields.isActive;

    const [doctor] = await db
      .update(doctorsTable)
      .set(updates)
      .where(eq(doctorsTable.id, input.doctorId!))
      .returning();

    if (!doctor) return { ok: false, reason: "Doctor not found", status: 404 };
    return { ok: true, doctor };
  }

  /**
   * Admin creates or updates a pharmacy record (optionally assigning a login user).
   */
  static async runPharmacyUpsertWorkflow(input: {
    mode: "create" | "update";
    pharmacyId?: number;
    fields: PharmacyFields;
  }): Promise<
    | { ok: true; pharmacy: typeof pharmaciesTable.$inferSelect }
    | WorkflowError
  > {
    const validated = await ProviderAgent.run({
      kind: "pharmacy",
      mode: input.mode,
      fields: input.fields,
    });
    if (!validated.ok) return validated;
    const fields = validated.normalized as PharmacyFields;

    if (input.mode === "create") {
      const [pharmacy] = await db
        .insert(pharmaciesTable)
        .values({
          name: fields.name!,
          city: fields.city!,
          state: fields.state!,
          address: fields.address!,
          phone: fields.phone ?? null,
          openHours: fields.openHours ?? null,
          isOpen24h: fields.isOpen24h ?? false,
          userId: fields.userId ?? null,
          isActive: fields.isActive ?? true,
        })
        .returning();
      if (!pharmacy) return { ok: false, reason: "Failed to create pharmacy", status: 500 };
      return { ok: true, pharmacy };
    }

    const updates: Partial<typeof pharmaciesTable.$inferInsert> = {};
    if (fields.name !== undefined) updates.name = fields.name;
    if (fields.city !== undefined) updates.city = fields.city;
    if (fields.state !== undefined) updates.state = fields.state;
    if (fields.address !== undefined) updates.address = fields.address;
    if (fields.phone !== undefined) updates.phone = fields.phone;
    if (fields.openHours !== undefined) updates.openHours = fields.openHours;
    if (fields.isOpen24h !== undefined) updates.isOpen24h = fields.isOpen24h;
    if (fields.userId !== undefined) updates.userId = fields.userId;
    if (fields.isActive !== undefined) updates.isActive = fields.isActive;

    const [pharmacy] = await db
      .update(pharmaciesTable)
      .set(updates)
      .where(eq(pharmaciesTable.id, input.pharmacyId!))
      .returning();

    if (!pharmacy) return { ok: false, reason: "Pharmacy not found", status: 404 };
    return { ok: true, pharmacy };
  }

  /**
   * Pharmacy user updates the editable fields of their own linked pharmacy.
   */
  static async runPharmacyProfileUpdateWorkflow(input: {
    pharmacyUserId: number;
    fields: PharmacyFields;
  }): Promise<
    | { ok: true; pharmacy: typeof pharmaciesTable.$inferSelect }
    | WorkflowError
  > {
    const [existing] = await db
      .select()
      .from(pharmaciesTable)
      .where(eq(pharmaciesTable.userId, input.pharmacyUserId))
      .limit(1);

    if (!existing) {
      return { ok: false, reason: "No pharmacy linked to this account", status: 404 };
    }

    const validated = await ProviderAgent.run({
      kind: "pharmacy",
      mode: "update",
      fields: input.fields,
    });
    if (!validated.ok) return validated;
    const fields = validated.normalized as PharmacyFields;

    const updates: Partial<typeof pharmaciesTable.$inferInsert> = {};
    if (fields.address !== undefined) updates.address = fields.address;
    if (fields.phone !== undefined) updates.phone = fields.phone;
    if (fields.openHours !== undefined) updates.openHours = fields.openHours;
    if (fields.isOpen24h !== undefined) updates.isOpen24h = fields.isOpen24h;

    const [pharmacy] = await db
      .update(pharmaciesTable)
      .set(updates)
      .where(eq(pharmaciesTable.id, existing.id))
      .returning();

    if (!pharmacy) return { ok: false, reason: "Failed to update pharmacy", status: 500 };
    return { ok: true, pharmacy };
  }

  /**
   * A patient sends a medication/availability request to a specific pharmacy.
   * The request is validated + persisted, then the pharmacy's linked login user
   * (if any) is notified so it appears on their dashboard.
   */
  static async runPharmacyRequestWorkflow(input: {
    patientUserId: number;
    pharmacyId: number;
    medicationName: string;
    note?: string | null;
  }): Promise<
    | { ok: true; request: typeof pharmacyRequestsTable.$inferSelect }
    | WorkflowError
  > {
    const validated = await PharmacyRequestAgent.run({
      pharmacyId: input.pharmacyId,
      medicationName: input.medicationName,
      note: input.note,
    });
    if (!validated.ok) {
      return { ok: false, reason: validated.reason, status: validated.status };
    }

    const [request] = await db
      .insert(pharmacyRequestsTable)
      .values({
        patientUserId: input.patientUserId,
        pharmacyId: validated.normalized.pharmacyId,
        medicationName: validated.normalized.medicationName,
        note: validated.normalized.note,
      })
      .returning();

    if (!request) {
      return { ok: false, reason: "Failed to persist pharmacy request", status: 500 };
    }

    // Notify the pharmacy provider (only pharmacies with a linked login account
    // can sign in to the dashboard, so notifications are keyed to that user).
    const pharmacyUserId = validated.pharmacy.userId;
    if (pharmacyUserId !== null) {
      const [patient] = await db
        .select({ name: usersTable.name })
        .from(usersTable)
        .where(eq(usersTable.id, input.patientUserId))
        .limit(1);

      await OrchestratorService.createNotification({
        recipientUserId: pharmacyUserId,
        type: "pharmacy_request",
        pharmacyRequestId: request.id,
        patientName: patient?.name ?? null,
        medicationName: validated.normalized.medicationName,
      });
    }

    return { ok: true, request };
  }

  static async runProviderNotificationsWorkflow(input: {
    userId: number;
  }): Promise<
    | {
        ok: true;
        notifications: (typeof notificationsTable.$inferSelect)[];
        unreadCount: number;
      }
    | WorkflowError
  > {
    const notifications = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.recipientUserId, input.userId))
      .orderBy(desc(notificationsTable.createdAt));

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { ok: true, notifications, unreadCount };
  }

  /**
   * Marks a provider's notifications as read. When `ids` is omitted, all of the
   * provider's notifications are marked read. Only the recipient's own rows are
   * ever touched.
   */
  static async runMarkNotificationsReadWorkflow(input: {
    userId: number;
    ids?: number[] | null;
  }): Promise<
    | {
        ok: true;
        notifications: (typeof notificationsTable.$inferSelect)[];
        unreadCount: number;
      }
    | WorkflowError
  > {
    const conditions = [eq(notificationsTable.recipientUserId, input.userId)];
    if (input.ids && input.ids.length > 0) {
      conditions.push(inArray(notificationsTable.id, input.ids));
    }

    await db
      .update(notificationsTable)
      .set({ isRead: true })
      .where(and(...conditions));

    return OrchestratorService.runProviderNotificationsWorkflow({ userId: input.userId });
  }

  /**
   * Self-service password reset request:
   *   PasswordResetAgent (validate email + mint token) -> persist token hash ->
   *   email the reset link.
   *
   * Always neutral: returns ok:true whether or not an account exists, so the
   * response never reveals which emails are registered. Only a malformed email
   * yields a 4xx (that is not account enumeration).
   */
  static async runPasswordResetRequestWorkflow(input: {
    email: string;
  }): Promise<{ ok: true } | WorkflowError> {
    const validated = await PasswordResetAgent.run({ mode: "request", email: input.email });
    if (!validated.ok) return validated;
    if (validated.mode !== "request") return { ok: false, reason: "Invalid request", status: 400 };

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, validated.email))
      .limit(1);

    // Neutral response: silently succeed when no account matches.
    if (!user) {
      logger.info({ email: validated.email }, "password reset requested for unknown email");
      return { ok: true };
    }

    // Invalidate any outstanding, unused tokens for this user before issuing a new one.
    await db
      .update(passwordResetTokensTable)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResetTokensTable.userId, user.id),
          isNull(passwordResetTokensTable.usedAt),
        ),
      );

    await db.insert(passwordResetTokensTable).values({
      userId: user.id,
      tokenHash: validated.tokenHash,
      expiresAt: validated.expiresAt,
    });

    const domain = (process.env["REPLIT_DOMAINS"] || "").split(",")[0]?.trim();
    const baseUrl = domain ? `https://${domain}` : "";
    const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(validated.token)}`;

    try {
      await sendEmail({
        to: user.email,
        subject: "Reset your EazyHealth password",
        text:
          `Hello ${user.name},\n\n` +
          `We received a request to reset your EazyHealth password. ` +
          `Use the link below to choose a new password. This link expires in 1 hour and can be used once.\n\n` +
          `${resetUrl}\n\n` +
          `If you did not request this, you can safely ignore this email — your password will not change.\n\n` +
          `— The EazyHealth Team`,
        html:
          `<p>Hello ${user.name},</p>` +
          `<p>We received a request to reset your EazyHealth password. ` +
          `Click the button below to choose a new password. This link expires in <strong>1 hour</strong> and can be used once.</p>` +
          `<p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#0d9488;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Reset your password</a></p>` +
          `<p>Or paste this link into your browser:<br><a href="${resetUrl}">${resetUrl}</a></p>` +
          `<p>If you did not request this, you can safely ignore this email — your password will not change.</p>` +
          `<p>— The EazyHealth Team</p>`,
      });
    } catch (err) {
      // Log but stay neutral to the caller: never reveal whether an email was sent.
      logger.error({ err, userId: user.id }, "password reset email failed to send");
    }

    return { ok: true };
  }

  /**
   * Self-service password reset confirmation:
   *   PasswordResetAgent (validate token + password) -> verify token is live ->
   *   set new password -> single-use invalidation of the token.
   */
  static async runPasswordResetConfirmWorkflow(input: {
    token: string;
    password: string;
  }): Promise<{ ok: true } | WorkflowError> {
    const validated = await PasswordResetAgent.run({
      mode: "confirm",
      token: input.token,
      password: input.password,
    });
    if (!validated.ok) return validated;
    if (validated.mode !== "confirm") return { ok: false, reason: "Invalid request", status: 400 };

    // Hash the new password before opening the transaction to keep the
    // transaction short (bcrypt is intentionally slow).
    const passwordHash = await bcrypt.hash(validated.password, 10);
    const now = new Date();

    return await db.transaction(async (tx) => {
      // Atomically consume the token: only the first concurrent request whose
      // token is still live (unused + unexpired) claims the row. This closes
      // the check-then-act race that would otherwise let a token be reused.
      const [claimed] = await tx
        .update(passwordResetTokensTable)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResetTokensTable.tokenHash, validated.tokenHash),
            isNull(passwordResetTokensTable.usedAt),
            gt(passwordResetTokensTable.expiresAt, now),
          ),
        )
        .returning({ userId: passwordResetTokensTable.userId });

      if (!claimed) {
        return { ok: false, reason: "This reset link is invalid or has expired", status: 400 };
      }

      await tx
        .update(usersTable)
        .set({ passwordHash })
        .where(eq(usersTable.id, claimed.userId));

      // Single-use: clear any other outstanding tokens for this user.
      await tx
        .update(passwordResetTokensTable)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResetTokensTable.userId, claimed.userId),
            isNull(passwordResetTokensTable.usedAt),
          ),
        );

      return { ok: true };
    });
  }

  /**
   * Validates and persists a single provider notification via NotificationAgent.
   * Failures are logged but never block the originating workflow.
   */
  private static async createNotification(input: {
    recipientUserId: number;
    type: NotificationType;
    consultationId?: number | null;
    reportId?: number | null;
    pharmacyRequestId?: number | null;
    patientName?: string | null;
    medicationName?: string | null;
    doctorName?: string | null;
  }): Promise<void> {
    const validated = await NotificationAgent.run(input);
    if (!validated.ok) {
      logger.warn(
        { recipientUserId: input.recipientUserId, type: input.type, reason: validated.reason },
        "orchestrator:notification skipped",
      );
      return;
    }

    await db.insert(notificationsTable).values({
      recipientUserId: validated.normalized.recipientUserId,
      type: validated.normalized.type,
      consultationId: validated.normalized.consultationId,
      reportId: validated.normalized.reportId,
      pharmacyRequestId: validated.normalized.pharmacyRequestId,
      message: validated.normalized.message,
    });
  }

  private static async resolveDoctorForUser(
    userId: number,
  ): Promise<typeof doctorsTable.$inferSelect | null> {
    const [doctor] = await db
      .select()
      .from(doctorsTable)
      .where(eq(doctorsTable.userId, userId))
      .limit(1);
    return doctor ?? null;
  }
}

/**
 * An access record grants the doctor visibility while consent is given, it has
 * not been revoked, and the consultation has not ended.
 */
export function accessIsActive(
  access: typeof consultationReportAccessTable.$inferSelect,
  consultationStatus: string,
): boolean {
  return (
    access.consentGiven &&
    access.revokedAt === null &&
    (consultationStatus === "pending" || consultationStatus === "confirmed")
  );
}
