import { db, pharmaciesTable } from "@workspace/db";
import { ilike, or, and, eq, type SQL } from "drizzle-orm";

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
    const conditions: SQL[] = [eq(pharmaciesTable.isActive, true)];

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

    const filtered = await db
      .select()
      .from(pharmaciesTable)
      .where(and(...conditions));

    return { ok: true, pharmacies: filtered };
  }
}
