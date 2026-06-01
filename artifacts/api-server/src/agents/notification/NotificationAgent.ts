export type NotificationType = "consultation_booked" | "report_shared";

export type NotificationInput = {
  recipientUserId: number;
  type: NotificationType;
  consultationId?: number | null;
  reportId?: number | null;
  patientName?: string | null;
};

export type NotificationResult =
  | {
      ok: true;
      normalized: {
        recipientUserId: number;
        type: NotificationType;
        consultationId: number | null;
        reportId: number | null;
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
        message,
      },
    };
  }
}
