import { generateMockAnalysis } from "../../lib/mockAnalysis.js";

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
  static async run(input: ReportReviewInput): Promise<ReportReviewResult> {
    const analysis = generateMockAnalysis(input.reportType);
    return { ok: true, analysis };
  }
}
