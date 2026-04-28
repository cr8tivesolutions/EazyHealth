import { Router } from "express";
import { db, reportsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { generateMockAnalysis } from "../lib/mockAnalysis.js";
import { CreateReportBody } from "@workspace/api-zod";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  const reports = await db
    .select()
    .from(reportsTable)
    .where(eq(reportsTable.userId, req.userId!))
    .orderBy(desc(reportsTable.createdAt));

  res.json(reports.map(formatReport));
});

router.post("/", async (req, res) => {
  const parsed = CreateReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { title, reportType, fileUrl, fileType, notes } = parsed.data;

  const analysisResult = generateMockAnalysis(reportType as Parameters<typeof generateMockAnalysis>[0]);

  const [report] = await db
    .insert(reportsTable)
    .values({
      userId: req.userId!,
      title,
      reportType: reportType as typeof reportsTable.$inferInsert["reportType"],
      fileUrl: fileUrl ?? null,
      fileType: fileType ?? null,
      notes: notes ?? null,
      analysisResult,
    })
    .returning();

  if (!report) {
    res.status(500).json({ error: "Failed to create report" });
    return;
  }

  res.status(201).json(formatReport(report));
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid report ID" });
    return;
  }

  const [report] = await db.select().from(reportsTable).where(eq(reportsTable.id, id)).limit(1);

  if (!report || report.userId !== req.userId) {
    res.status(404).json({ error: "Report not found" });
    return;
  }

  res.json(formatReport(report));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid report ID" });
    return;
  }

  const [report] = await db.select().from(reportsTable).where(eq(reportsTable.id, id)).limit(1);

  if (!report || report.userId !== req.userId) {
    res.status(404).json({ error: "Report not found" });
    return;
  }

  await db.delete(reportsTable).where(eq(reportsTable.id, id));
  res.json({ message: "Report deleted successfully" });
});

function formatReport(report: typeof reportsTable.$inferSelect) {
  return {
    id: report.id,
    userId: report.userId,
    title: report.title,
    reportType: report.reportType,
    fileUrl: report.fileUrl,
    fileType: report.fileType,
    notes: report.notes,
    analysisResult: report.analysisResult,
    createdAt: report.createdAt,
  };
}

export default router;
