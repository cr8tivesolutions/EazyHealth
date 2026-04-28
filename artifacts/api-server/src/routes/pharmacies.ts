import { Router } from "express";
import { GetPharmaciesQueryParams } from "@workspace/api-zod";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";

const router = Router();

router.get("/", async (req, res) => {
  const parsed = GetPharmaciesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query parameters" });
    return;
  }

  const result = await OrchestratorService.runPharmacySearchWorkflow({
    city: parsed.data.city,
    search: parsed.data.search,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json(result.pharmacies);
});

export default router;
