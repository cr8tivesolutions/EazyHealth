export type ReportReviewInput = {
  reportType:
    | "blood_test"
    | "urinalysis"
    | "x_ray"
    | "ecg"
    | "malaria_test"
    | "typhoid_test"
    | "other";
};

export type AnalysisResult = {
  summary: string;
  riskLevel: "low" | "moderate" | "high";
  findings: string[];
  recommendations: string[];
  disclaimer: string;
};

export type ReportReviewResult =
  | { ok: true; analysis: AnalysisResult }
  | { ok: false; reason: string; status: number };

export class ReportReviewAgent {
  static async run(_input: ReportReviewInput): Promise<ReportReviewResult> {
    // Fail closed until real file storage and a reviewed analysis workflow exist.
    return {
      ok: false,
      status: 503,
      reason: "Report upload and automated analysis are unavailable. No document has been stored or analysed. Please consult a qualified health professional about your report.",
    };
  }
}
