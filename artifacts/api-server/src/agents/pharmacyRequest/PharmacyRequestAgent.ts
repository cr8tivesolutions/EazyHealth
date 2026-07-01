import { db, pharmaciesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type PharmacyRequestInput = {
  pharmacyId: number;
  medicationName: string;
  note?: string | null;
};

export type PharmacyRequestResult =
  | {
      ok: true;
      normalized: {
        pharmacyId: number;
        medicationName: string;
        note: string | null;
      };
      pharmacy: typeof pharmaciesTable.$inferSelect;
    }
  | { ok: false; reason: string; status: number };

/**
 * PharmacyRequestAgent validates a patient's request to a pharmacy: it checks
 * the medication name is present, normalizes the optional note, and confirms the
 * target pharmacy exists and is active. It is the single place that decides
 * whether a pharmacy request is well-formed.
 */
export class PharmacyRequestAgent {
  static async run(input: PharmacyRequestInput): Promise<PharmacyRequestResult> {
    const medicationName = input.medicationName?.trim();
    if (!medicationName || medicationName.length < 2) {
      return {
        ok: false,
        reason: "Please enter the medication or item you need (at least 2 characters)",
        status: 400,
      };
    }
    if (medicationName.length > 200) {
      return { ok: false, reason: "Medication name is too long", status: 400 };
    }

    const note = input.note?.trim();
    if (note && note.length > 500) {
      return { ok: false, reason: "Note is too long (max 500 characters)", status: 400 };
    }

    const [pharmacy] = await db
      .select()
      .from(pharmaciesTable)
      .where(eq(pharmaciesTable.id, input.pharmacyId))
      .limit(1);

    if (!pharmacy || !pharmacy.isActive) {
      return { ok: false, reason: "Pharmacy not available", status: 404 };
    }

    return {
      ok: true,
      normalized: {
        pharmacyId: input.pharmacyId,
        medicationName,
        note: note || null,
      },
      pharmacy,
    };
  }
}
