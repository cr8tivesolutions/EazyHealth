import { Router } from "express";
import { db, usersTable, reportsTable, pharmaciesTable, remindersTable } from "@workspace/db";
import { desc, count, sql } from "drizzle-orm";
import { requireAdmin } from "../lib/auth.js";

const router = Router();

router.use(requireAdmin);

router.get("/stats", async (_req, res) => {
  const [userCount] = await db.select({ count: count() }).from(usersTable);
  const [reportCount] = await db.select({ count: count() }).from(reportsTable);
  const [pharmacyCount] = await db.select({ count: count() }).from(pharmaciesTable);
  const [reminderCount] = await db.select({ count: count() }).from(remindersTable);

  const reportsByType = await db
    .select({
      type: reportsTable.reportType,
      count: count(),
    })
    .from(reportsTable)
    .groupBy(reportsTable.reportType);

  const recentReports = await db
    .select()
    .from(reportsTable)
    .orderBy(desc(reportsTable.createdAt))
    .limit(5);

  res.json({
    totalUsers: userCount?.count ?? 0,
    totalReports: reportCount?.count ?? 0,
    totalPharmacies: pharmacyCount?.count ?? 0,
    totalReminders: reminderCount?.count ?? 0,
    reportsByType: reportsByType.map((r) => ({ type: r.type, count: Number(r.count) })),
    recentReports: recentReports.map((r) => ({
      id: r.id,
      userId: r.userId,
      title: r.title,
      reportType: r.reportType,
      fileUrl: r.fileUrl,
      fileType: r.fileType,
      notes: r.notes,
      analysisResult: r.analysisResult,
      createdAt: r.createdAt,
    })),
  });
});

router.get("/users", async (_req, res) => {
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  res.json(
    users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt,
    }))
  );
});

router.get("/reports", async (_req, res) => {
  const reports = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt));
  res.json(
    reports.map((r) => ({
      id: r.id,
      userId: r.userId,
      title: r.title,
      reportType: r.reportType,
      fileUrl: r.fileUrl,
      fileType: r.fileType,
      notes: r.notes,
      analysisResult: r.analysisResult,
      createdAt: r.createdAt,
    }))
  );
});

export default router;
