export type MedicationInput = {
  medicationName: string;
  dosage: string;
  frequency: string;
  reminderTime: string;
};

export type MedicationFrequency =
  | "once_daily"
  | "twice_daily"
  | "three_times_daily"
  | "as_needed"
  | "weekly";

export type MedicationResult =
  | {
      ok: true;
      normalized: {
        medicationName: string;
        dosage: string;
        frequency: MedicationFrequency;
        reminderTime: string;
      };
      warnings: string[];
    }
  | { ok: false; reason: string; status: number };

const ALLOWED_FREQUENCY = new Set<MedicationFrequency>([
  "once_daily",
  "twice_daily",
  "three_times_daily",
  "as_needed",
  "weekly",
]);

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class MedicationAgent {
  static async run(input: MedicationInput): Promise<MedicationResult> {
    const medicationName = input.medicationName?.trim();
    const dosage = input.dosage?.trim();
    const reminderTime = input.reminderTime?.trim();

    if (!medicationName) {
      return { ok: false, reason: "Medication name is required", status: 400 };
    }
    if (!dosage) {
      return { ok: false, reason: "Dosage is required", status: 400 };
    }
    if (!ALLOWED_FREQUENCY.has(input.frequency as MedicationFrequency)) {
      return { ok: false, reason: "Invalid frequency", status: 400 };
    }
    if (!TIME_PATTERN.test(reminderTime)) {
      return { ok: false, reason: "Invalid reminder time format (HH:MM)", status: 400 };
    }

    const warnings: string[] = [];
    const lower = medicationName.toLowerCase();
    if (lower.includes("paracetamol") || lower.includes("acetaminophen")) {
      warnings.push("Do not exceed 4g of paracetamol per day.");
    }
    if (lower.includes("ibuprofen")) {
      warnings.push("Take ibuprofen with food to avoid stomach upset.");
    }

    return {
      ok: true,
      normalized: {
        medicationName,
        dosage,
        frequency: input.frequency as MedicationFrequency,
        reminderTime,
      },
      warnings,
    };
  }
}
