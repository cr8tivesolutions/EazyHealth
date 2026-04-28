export type IntakeReportInput = {
  userId: number;
  title: string;
  reportType: string;
  fileUrl?: string | null;
  fileType?: string | null;
  notes?: string | null;
};

export type IntakeReportResult = {
  ok: true;
  normalized: {
    userId: number;
    title: string;
    reportType:
      | "blood_test"
      | "urinalysis"
      | "x_ray"
      | "ecg"
      | "malaria_test"
      | "typhoid_test"
      | "other";
    fileUrl: string | null;
    fileType: string | null;
    notes: string | null;
  };
};

export type IntakeFailure = { ok: false; reason: string; status: number };

const ALLOWED_REPORT_TYPES = new Set([
  "blood_test",
  "urinalysis",
  "x_ray",
  "ecg",
  "malaria_test",
  "typhoid_test",
  "other",
]);

export class IntakeAgent {
  static async run(
    input: IntakeReportInput,
  ): Promise<IntakeReportResult | IntakeFailure> {
    const title = input.title?.trim();
    if (!title) {
      return { ok: false, reason: "Report title is required", status: 400 };
    }

    if (!ALLOWED_REPORT_TYPES.has(input.reportType)) {
      return { ok: false, reason: "Unsupported report type", status: 400 };
    }

    return {
      ok: true,
      normalized: {
        userId: input.userId,
        title,
        reportType: input.reportType as IntakeReportResult["normalized"]["reportType"],
        fileUrl: input.fileUrl?.trim() || null,
        fileType: input.fileType?.trim() || null,
        notes: input.notes?.trim() || null,
      },
    };
  }
}
