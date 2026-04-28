import type { TriageDecision } from "../triage/TriageAgent.js";

export type EscalationInput = {
  triage: TriageDecision;
  reportTitle?: string;
};

export type EscalationDecision = {
  escalated: boolean;
  severity: "info" | "warning" | "critical";
  message: string;
  nextSteps: string[];
};

export type EscalationResult =
  | { ok: true; escalation: EscalationDecision }
  | { ok: false; reason: string; status: number };

export class EscalationAgent {
  static async run(input: EscalationInput): Promise<EscalationResult> {
    if (!input.triage.requiresEscalation) {
      return {
        ok: true,
        escalation: {
          escalated: false,
          severity: "info",
          message: "No escalation required.",
          nextSteps: [],
        },
      };
    }

    return {
      ok: true,
      escalation: {
        escalated: true,
        severity: "critical",
        message:
          "Your results indicate a high-risk finding. Please seek qualified medical care promptly.",
        nextSteps: [
          "Book a virtual consultation with an EazyHealth doctor",
          "Visit the nearest pharmacy or clinic if symptoms are severe",
          "Do not self-medicate",
        ],
      },
    };
  }
}
