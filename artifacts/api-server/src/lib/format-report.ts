import type { reportsTable } from "@workspace/db";

export function formatReport(report: typeof reportsTable.$inferSelect) {
  return {
    id: report.id,
    userId: report.userId,
    title: report.title,
    reportType: report.reportType,
    fileUrl: report.fileUrl === "mock-url.pdf" ? null : report.fileUrl,
    fileType: report.fileType,
    notes: report.notes,
    // Historical findings were simulated, not derived from report contents.
    // Preserve stored records, but never serve these findings as medical results.
    analysisResult: null,
    createdAt: report.createdAt,
  };
}
