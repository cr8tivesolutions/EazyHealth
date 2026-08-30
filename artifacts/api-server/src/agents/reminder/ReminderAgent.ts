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

export function toReminderDate(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : toReminderDate(value.toISOString().slice(0, 10));
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return value;
}

// Check raw HTTP dates before the generated schema can coerce February 30
// into a different, apparently valid Date object.
export function hasValidReminderDates(body: unknown): boolean {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const values = body as Record<string, unknown>;
  if ("startDate" in values && toReminderDate(values.startDate) === null) return false;
  if ("endDate" in values && values.endDate !== null && toReminderDate(values.endDate) === null) return false;
  return true;
}

export class ReminderAgent {
  static async run(input: ReminderInput): Promise<ReminderResult> {
    const startDate = toReminderDate(input.startDate);
    if (!startDate) {
      return { ok: false, reason: "Invalid start date", status: 400 };
    }

    let endDate: string | null = null;
    if (input.endDate != null && input.endDate !== "") {
      endDate = toReminderDate(input.endDate);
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
