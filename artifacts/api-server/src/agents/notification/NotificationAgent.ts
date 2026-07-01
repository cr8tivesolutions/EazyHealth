export type NotificationType = "consultation_booked" | "report_shared" | "pharmacy_request";

export type NotificationInput = {
  recipientUserId: number;
  type: NotificationType;
  consultationId?: number | null;
  reportId?: number | null;
  pharmacyRequestId?: number | null;
  patientName?: string | null;
  medicationName?: string | null;
};

export type NotificationResult =
  | {
      ok: true;
      normalized: {
        recipientUserId: number;
        type: NotificationType;
        consultationId: number | null;
        reportId: number | null;
        pharmacyRequestId: number | null;
        message: string;
      };
    }
  | { ok: false; reason: string; status: number };

/**
 * NotificationAgent validates a provider-facing notification and produces the
 * human-readable message to persist. It is the single place that decides what a
 * provider notification says, so the orchestrator never hand-builds copy.
 */
export class NotificationAgent {
  static async run(input: NotificationInput): Promise<NotificationResult> {
    if (!Number.isInteger(input.recipientUserId) || input.recipientUserId <= 0) {
      return { ok: false, reason: "A valid recipient is required", status: 400 };
    }

    const patient = input.patientName?.trim();
    let message: string;

    switch (input.type) {
      case "consultation_booked":
        message = patient
          ? `${patient} booked a new consultation with you.`
          : "A patient booked a new consultation with you.";
        break;
      case "report_shared":
        message = patient
          ? `${patient} shared a medical report with you.`
          : "A patient shared a medical report with you.";
        break;
      case "pharmacy_request": {
        const medication = input.medicationName?.trim();
        const who = patient ?? "A patient";
        message = medication
          ? `${who} requested "${medication}" from your pharmacy.`
          : `${who} sent a medication request to your pharmacy.`;
        break;
      }
      default:
        return { ok: false, reason: "Unknown notification type", status: 400 };
    }

    return {
      ok: true,
      normalized: {
        recipientUserId: input.recipientUserId,
        type: input.type,
        consultationId: input.consultationId ?? null,
        reportId: input.reportId ?? null,
        pharmacyRequestId: input.pharmacyRequestId ?? null,
        message,
      },
    };
  }
}
