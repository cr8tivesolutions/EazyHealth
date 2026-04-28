import { db, pharmaciesTable } from "@workspace/db";
import { ilike, or, and, type SQL } from "drizzle-orm";

export type PharmacyLocatorInput = {
  city?: string;
  search?: string;
};

export type Pharmacy = typeof pharmaciesTable.$inferSelect;

export type PharmacyLocatorResult =
  | { ok: true; pharmacies: Pharmacy[] }
  | { ok: false; reason: string; status: number };

export class PharmacyLocatorAgent {
  static async run(input: PharmacyLocatorInput): Promise<PharmacyLocatorResult> {
    const conditions: SQL[] = [];

    const city = input.city?.trim();
    if (city) {
      conditions.push(ilike(pharmaciesTable.city, `%${city}%`));
    }

    const search = input.search?.trim();
    if (search) {
      const searchTerm = `%${search}%`;
      const orClause = or(
        ilike(pharmaciesTable.name, searchTerm),
        ilike(pharmaciesTable.address, searchTerm),
        ilike(pharmaciesTable.city, searchTerm),
      );
      if (orClause) {
        conditions.push(orClause);
      }
    }

    const query = db.select().from(pharmaciesTable).$dynamic();
    const filtered = conditions.length > 0
      ? await query.where(and(...conditions))
      : await query;

    return { ok: true, pharmacies: filtered };
  }
}
