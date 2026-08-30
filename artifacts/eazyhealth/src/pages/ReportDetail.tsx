import { useParams, Link } from "wouter";
import { useGetReport, getGetReportQueryKey } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: report, isLoading, isError, refetch } = useGetReport(Number(id), {
    query: { enabled: !!id, queryKey: getGetReportQueryKey(Number(id)) },
  });

  if (isLoading) {
    return <div className="container mx-auto p-4 py-8 max-w-4xl"><Skeleton className="h-64 w-full" /></div>;
  }

  if (isError || !report) {
    return (
      <div className="container mx-auto p-4 py-8 max-w-4xl space-y-4">
        <h1 className="text-2xl font-bold">Report unavailable</h1>
        <p>The record could not be loaded. It may no longer be available to your account.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => refetch()}>Try again</Button>
          <Button variant="outline" asChild><Link href="/reports">Back to reports</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 py-8 max-w-4xl space-y-6">
      <Button variant="outline" asChild><Link href="/reports">Back to all reports</Link></Button>
      <div>
        <h1 className="text-3xl font-bold mb-2">{report.title}</h1>
        <p className="text-muted-foreground">Record created {format(new Date(report.createdAt), "MMMM d, yyyy")}</p>
      </div>
      <Card>
        <CardHeader><CardTitle>No medical analysis is available</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p>Previous demonstration findings were simulated, not based on your document. They have been hidden and must not be used for health decisions.</p>
          <p>Report upload and analysis are unavailable. Keep your original document and discuss it with a qualified health professional.</p>
          {report.notes && <div><h2 className="font-semibold mb-2">Your saved notes</h2><p className="whitespace-pre-wrap">{report.notes}</p></div>}
        </CardContent>
      </Card>
    </div>
  );
}
