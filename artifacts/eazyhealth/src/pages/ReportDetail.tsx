import { useParams, Link } from "wouter";
import { useGetReport, getGetReportQueryKey } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowLeft, Download, FileText, CheckCircle2, AlertTriangle, AlertOctagon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: report, isLoading } = useGetReport(Number(id), {
    query: { enabled: !!id, queryKey: getGetReportQueryKey(Number(id)) }
  });

  if (isLoading) {
    return (
      <div className="container mx-auto p-4 py-8 max-w-4xl space-y-6">
        <Skeleton className="h-8 w-32 mb-4" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="container mx-auto p-4 py-8 max-w-4xl text-center">
        <h2 className="text-2xl font-bold mb-4">Report not found</h2>
        <Button asChild><Link href="/reports">Back to Reports</Link></Button>
      </div>
    );
  }

  const { analysisResult } = report;

  const hasOriginalFile =
    !!report.fileUrl && report.fileUrl.trim() !== "" && report.fileUrl !== "mock-url.pdf";

  const RiskIcon = analysisResult?.riskLevel === 'high' ? AlertOctagon : 
                   analysisResult?.riskLevel === 'moderate' ? AlertTriangle : 
                   CheckCircle2;
  
  const riskColor = analysisResult?.riskLevel === 'high' ? 'text-destructive bg-destructive/10' : 
                    analysisResult?.riskLevel === 'moderate' ? 'text-accent-foreground bg-accent/20' : 
                    'text-primary bg-primary/10';

  return (
    <div className="container mx-auto p-4 py-8 max-w-4xl">
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild className="mb-4 text-muted-foreground hover:text-foreground">
          <Link href="/reports" className="flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Back to all reports
          </Link>
        </Button>
        
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">{report.title}</h1>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <FileText className="w-4 h-4" /> {report.reportType.replace("_", " ")}
              </span>
              <span>•</span>
              <span>Uploaded on {format(new Date(report.createdAt), "MMMM d, yyyy")}</span>
            </div>
          </div>
          
          {hasOriginalFile ? (
            <Button variant="outline" className="shrink-0" asChild data-testid="button-download-original">
              <a href={report.fileUrl!} target="_blank" rel="noopener noreferrer">
                <Download className="w-4 h-4 mr-2" /> View Original File
              </a>
            </Button>
          ) : (
            <div className="shrink-0 flex flex-col items-start md:items-end gap-1">
              <Button variant="outline" disabled data-testid="button-download-original">
                <Download className="w-4 h-4 mr-2" /> View Original File
              </Button>
              <p className="text-xs text-muted-foreground">Original file not available for this report.</p>
            </div>
          )}
        </div>
      </div>

      {!analysisResult ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            Analysis is currently processing for this report. Please check back later.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Summary & Risk Level */}
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Plain English Summary</CardTitle>
                <CardDescription>What these results actually mean</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed">{analysisResult.summary}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Risk Level</CardTitle>
                <CardDescription>Overall assessment</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-6">
                <div className={`p-4 rounded-full mb-4 ${riskColor}`}>
                  <RiskIcon className="w-12 h-12" />
                </div>
                <span className="text-2xl font-bold capitalize">{analysisResult.riskLevel}</span>
              </CardContent>
            </Card>
          </div>

          {/* Findings & Recommendations */}
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Key Findings</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {analysisResult.findings.map((finding, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-xs font-semibold text-muted-foreground">{i + 1}</span>
                      </div>
                      <span className="text-foreground">{finding}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {analysisResult.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                      <span className="text-foreground">{rec}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Disclaimer */}
          <div className="bg-accent/10 border border-accent/30 rounded-lg p-5 mt-8 flex gap-4 items-start">
            <ShieldAlert className="w-6 h-6 text-accent shrink-0" />
            <div>
              <h4 className="font-semibold text-foreground mb-1">Important Safety Notice</h4>
              <p className="text-sm text-foreground/80 leading-relaxed">
                {analysisResult.disclaimer || "EazyHealth is not a diagnostic tool. We provide guidance, not emergency care. Always consult a qualified health professional for medical advice and treatment."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
