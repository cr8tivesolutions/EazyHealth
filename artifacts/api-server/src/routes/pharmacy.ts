import { Router } from "express";
import { db, pharmaciesTable } from "@workspace/db";
import type { notificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requirePharmacy } from "../lib/auth.js";
import { UpdatePharmacyProfileBody, MarkPharmacyNotificationsReadBody } from "@workspace/api-zod";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";

const router = Router();

router.use(requirePharmacy);

function formatNotification(n: typeof notificationsTable.$inferSelect) {
  return {
    id: n.id,
    type: n.type,
    message: n.message,
    isRead: n.isRead,
    consultationId: n.consultationId,
    reportId: n.reportId,
    pharmacyRequestId: n.pharmacyRequestId,
    createdAt: n.createdAt,
  };
}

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

router.get("/notifications", async (req, res) => {
  const result = await OrchestratorService.runProviderNotificationsWorkflow({
    userId: req.userId!,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    notifications: result.notifications.map(formatNotification),
    unreadCount: result.unreadCount,
  });
});

router.post("/notifications/read", async (req, res) => {
  const parsed = MarkPharmacyNotificationsReadBody.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const result = await OrchestratorService.runMarkNotificationsReadWorkflow({
    userId: req.userId!,
    ids: parsed.data.ids,
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }

  res.json({
    notifications: result.notifications.map(formatNotification),
    unreadCount: result.unreadCount,
  });
});

export default router;
