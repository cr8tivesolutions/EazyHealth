import { Router } from "express";
import { GetPharmaciesQueryParams, CreatePharmacyRequestBody } from "@workspace/api-zod";
import { requireRole } from "../lib/auth.js";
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

router.post("/:id/requests", requireRole("patient"), async (req, res) => {
  const pharmacyId = Number(req.params.id);
  if (!Number.isInteger(pharmacyId) || pharmacyId <= 0) {
    res.status(400).json({ error: "Invalid pharmacy id" });
    return;
  }

  const parsed = CreatePharmacyRequestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runPharmacyRequestWorkflow({
    patientUserId: req.userId!,
    pharmacyId,
    medicationName: parsed.data.medicationName,
    note: parsed.data.note,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.status(201).json(result.request);
});

export default router;
