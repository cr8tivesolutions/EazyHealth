import { Router } from "express";
import { db, pharmaciesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requirePharmacy } from "../lib/auth.js";
import { UpdatePharmacyProfileBody } from "@workspace/api-zod";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";

const router = Router();

router.use(requirePharmacy);

router.get("/me", async (req, res) => {
  const [pharmacy] = await db
    .select()
    .from(pharmaciesTable)
    .where(eq(pharmaciesTable.userId, req.userId!))
    .limit(1);

  if (!pharmacy) {
    res.status(404).json({ error: "No pharmacy linked to this account" });
    return;
  }

  res.json(pharmacy);
});

router.patch("/me", async (req, res) => {
  const parsed = UpdatePharmacyProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runPharmacyProfileUpdateWorkflow({
    pharmacyUserId: req.userId!,
    fields: parsed.data,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json(result.pharmacy);
});

export default router;
