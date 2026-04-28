import { Link } from "wouter";
import { useGetReports, getGetReportsQueryKey, useDeleteReport } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Plus, Trash2, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export default function Reports() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: reports, isLoading } = useGetReports({
    query: { queryKey: getGetReportsQueryKey() }
  });
  
  const deleteMutation = useDeleteReport();

  const handleDelete = (id: number) => {
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Report deleted" });
        queryClient.invalidateQueries({ queryKey: getGetReportsQueryKey() });
      }
    });
  };

  return (
    <div className="container mx-auto p-4 py-8 max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Medical Reports</h1>
          <p className="text-muted-foreground mt-1">Manage and review all your analyzed lab results.</p>
        </div>
        <Button asChild data-testid="button-new-report">
          <Link href="/upload" className="flex items-center gap-2">
            <Plus className="w-4 h-4" /> Upload New Report
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}><CardContent className="p-6"><Skeleton className="h-24 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : reports && reports.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reports.map(report => (
            <Card key={report.id} className="hover:shadow-md transition-shadow group">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="bg-primary/10 p-3 rounded-lg">
                      <FileText className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg text-foreground line-clamp-1" title={report.title}>{report.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(report.createdAt), "MMMM d, yyyy")}
                      </p>
                    </div>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity" data-testid={`button-delete-report-${report.id}`}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Report?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently remove "{report.title}" from your account. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(report.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
                
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium bg-muted px-2 py-1 rounded-md text-foreground uppercase tracking-wide">
                      {report.reportType.replace("_", " ")}
                    </span>
                    {report.analysisResult && (
                      <span className={`text-xs font-medium px-2 py-1 rounded-md ${
                        report.analysisResult.riskLevel === 'high' ? 'bg-destructive/10 text-destructive' :
                        report.analysisResult.riskLevel === 'moderate' ? 'bg-accent/20 text-accent-foreground' :
                        'bg-primary/10 text-primary'
                      }`}>
                        {report.analysisResult.riskLevel.charAt(0).toUpperCase() + report.analysisResult.riskLevel.slice(1)} Risk
                      </span>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" asChild className="text-primary hover:text-primary hover:bg-primary/5" data-testid={`link-report-details-${report.id}`}>
                    <Link href={`/reports/${report.id}`} className="flex items-center gap-1">
                      View Details <ArrowRight className="w-4 h-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-border p-12 text-center">
          <div className="w-20 h-20 bg-muted mx-auto rounded-full flex items-center justify-center mb-4">
            <FileText className="w-10 h-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2">No reports yet</h2>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Upload your first medical report to get a simplified, easy-to-understand analysis of your health data.
          </p>
          <Button asChild size="lg">
            <Link href="/upload">Upload a Report</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
