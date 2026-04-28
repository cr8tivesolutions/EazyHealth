export type ReminderInput = {
  startDate: string | Date;
  endDate?: string | Date | null;
  notes?: string | null;
};

export type ReminderResult =
  | {
      ok: true;
      normalized: {
        startDate: string;
        endDate: string | null;
        notes: string | null;
        isActive: true;
      };
    }
  | { ok: false; reason: string; status: number };

function toDateString(value: string | Date): string | null {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return null;
  // YYYY-MM-DD
  return d.toISOString().split("T")[0]!;
}

export class ReminderAgent {
  static async run(input: ReminderInput): Promise<ReminderResult> {
    const startDate = toDateString(input.startDate);
    if (!startDate) {
      return { ok: false, reason: "Invalid start date", status: 400 };
    }

    let endDate: string | null = null;
    if (input.endDate != null && input.endDate !== "") {
      endDate = toDateString(input.endDate);
      if (!endDate) {
        return { ok: false, reason: "Invalid end date", status: 400 };
      }
      if (endDate < startDate) {
        return { ok: false, reason: "End date must be after start date", status: 400 };
      }
    }

    const notes = input.notes?.toString().trim() || null;

    return {
      ok: true,
      normalized: { startDate, endDate, notes, isActive: true },
    };
  }
}
