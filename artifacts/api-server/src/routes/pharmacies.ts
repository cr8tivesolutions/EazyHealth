import { Router } from "express";
import { db, pharmaciesTable } from "@workspace/db";
import { eq, ilike, or } from "drizzle-orm";
import { GetPharmaciesQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const parsed = GetPharmaciesQueryParams.safeParse(req.query);
  const params = parsed.success ? parsed.data : {};

  let query = db.select().from(pharmaciesTable).$dynamic();

  if (params.city && params.city.trim()) {
    query = query.where(ilike(pharmaciesTable.city, `%${params.city.trim()}%`));
  }

  if (params.search && params.search.trim()) {
    const searchTerm = `%${params.search.trim()}%`;
    query = query.where(
      or(
        ilike(pharmaciesTable.name, searchTerm),
        ilike(pharmaciesTable.address, searchTerm),
        ilike(pharmaciesTable.city, searchTerm)
      )
    );
  }

  const pharmacies = await query;
  res.json(pharmacies);
});

export default router;
