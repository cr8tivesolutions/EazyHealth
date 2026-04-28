import {
  db,
  reportsTable,
  remindersTable,
  consultationsTable,
  doctorsTable,
} from "@workspace/db";
import { IntakeAgent } from "../agents/intake/IntakeAgent.js";
import { ReportReviewAgent } from "../agents/report-review/ReportReviewAgent.js";
import { TriageAgent, type TriageDecision } from "../agents/triage/TriageAgent.js";
import { MedicationAgent } from "../agents/medication/MedicationAgent.js";
import {
  PharmacyLocatorAgent,
  type Pharmacy,
} from "../agents/pharmacy-locator/PharmacyLocatorAgent.js";
import { BookingAgent } from "../agents/booking/BookingAgent.js";
import { ReminderAgent } from "../agents/reminder/ReminderAgent.js";
import {
  EscalationAgent,
  type EscalationDecision,
} from "../agents/escalation/EscalationAgent.js";
import { logger } from "../lib/logger.js";

export type WorkflowError = { ok: false; reason: string; status: number };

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
};

export type ConsultationBookingOutput = {
  ok: true;
  consultation: typeof consultationsTable.$inferSelect;
  doctor: typeof doctorsTable.$inferSelect;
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

    return { ok: true, consultation, doctor: booking.doctor };
  }
}
