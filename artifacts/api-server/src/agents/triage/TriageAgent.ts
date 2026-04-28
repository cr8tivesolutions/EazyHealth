import type { AnalysisResult } from "../report-review/ReportReviewAgent.js";

export type TriageInput = {
  analysis: AnalysisResult;
};

export type TriageDecision = {
  riskLevel: "low" | "moderate" | "high";
  requiresEscalation: boolean;
  suggestedActions: string[];
};

export type TriageResult =
  | { ok: true; triage: TriageDecision }
  | { ok: false; reason: string; status: number };

export class TriageAgent {
  static async run(input: TriageInput): Promise<TriageResult> {
    const { riskLevel } = input.analysis;
    const requiresEscalation = riskLevel === "high";

    const suggestedActions: string[] = [];
    if (riskLevel === "high") {
      suggestedActions.push(
        "See a qualified health professional immediately",
        "Consider booking a virtual consultation through EazyHealth",
      );
    } else if (riskLevel === "moderate") {
      suggestedActions.push(
        "Book a follow-up with your doctor within the next few days",
        "Monitor symptoms and keep notes",
      );
    } else {
      suggestedActions.push(
        "Continue routine self-care and healthy habits",
        "Re-test if symptoms appear or persist",
      );
    }

    return {
      ok: true,
      triage: {
        riskLevel,
        requiresEscalation,
        suggestedActions,
      },
    };
  }
}
