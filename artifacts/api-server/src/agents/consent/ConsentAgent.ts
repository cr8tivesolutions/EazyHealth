import { db, reportsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type ConsentInput = {
  patientUserId: number;
  reportId: number;
  shareReportConsent: boolean;
};

export type ConsentResult =
  | {
      ok: true;
      normalized: {
        patientUserId: number;
        reportId: number;
      };
    }
  | { ok: false; reason: string; status: number };

/**
 * ConsentAgent validates a patient's decision to share one of their reports
 * with a doctor for a single consultation. It is the only place that enforces
 * the "consent must be explicit and the report must belong to the patient"
 * rules used when attaching a report to a booking.
 */
export class ConsentAgent {
  static async run(input: ConsentInput): Promise<ConsentResult> {
    if (!input.shareReportConsent) {
      return {
        ok: false,
        reason: "Report sharing requires explicit consent",
        status: 400,
      };
    }

    const [report] = await db
      .select()
      .from(reportsTable)
      .where(eq(reportsTable.id, input.reportId))
      .limit(1);

    if (!report) {
      return { ok: false, reason: "Report not found", status: 404 };
    }

    if (report.userId !== input.patientUserId) {
      return { ok: false, reason: "You can only share your own reports", status: 403 };
    }

    return {
      ok: true,
      normalized: {
        patientUserId: input.patientUserId,
        reportId: input.reportId,
      },
    };
  }
}
