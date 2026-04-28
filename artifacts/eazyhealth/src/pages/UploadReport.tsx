import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useCreateReport, CreateReportBodyReportType } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileUp, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const uploadSchema = z.object({
  title: z.string().min(2, "Title is required"),
  reportType: z.nativeEnum(CreateReportBodyReportType),
  notes: z.string().optional(),
});

type UploadFormValues = z.infer<typeof uploadSchema>;

export default function UploadReport() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createReportMutation = useCreateReport();
  const [file, setFile] = useState<File | null>(null);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      title: "",
      reportType: "other" as CreateReportBodyReportType,
      notes: "",
    },
  });

  const onSubmit = (data: UploadFormValues) => {
    // In a real app, we would upload the file to storage here and get a URL
    // For this mockup, we just submit the metadata
    createReportMutation.mutate({
      data: {
        title: data.title,
        reportType: data.reportType,
        notes: data.notes,
        fileUrl: "mock-url.pdf", // Mock value
        fileType: file ? file.type : "application/pdf",
      }
    }, {
      onSuccess: (report) => {
        toast({ title: "Report uploaded successfully", description: "Analysis complete." });
        setLocation(`/reports/${report.id}`);
      },
      onError: (err) => {
        toast({ 
          title: "Upload failed", 
          description: "An error occurred while uploading. Please try again.",
          variant: "destructive"
        });
      }
    });
  };

  return (
    <div className="container mx-auto p-4 py-8 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Upload Medical Report</h1>
        <p className="text-muted-foreground">Upload your lab results for instant, easy-to-understand analysis.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Details</CardTitle>
          <CardDescription>Provide information about the test to help our system analyze it better.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title">Report Title</Label>
              <Input 
                id="title" 
                placeholder="e.g. Annual Blood Test 2024" 
                {...register("title")}
                data-testid="input-report-title"
              />
              {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reportType">Report Type</Label>
              <Select 
                onValueChange={(val) => setValue("reportType", val as CreateReportBodyReportType)}
                defaultValue="other"
              >
                <SelectTrigger id="reportType" data-testid="select-report-type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blood_test">Blood Test (CBC)</SelectItem>
                  <SelectItem value="urinalysis">Urinalysis</SelectItem>
                  <SelectItem value="x_ray">X-Ray</SelectItem>
                  <SelectItem value="ecg">ECG</SelectItem>
                  <SelectItem value="malaria_test">Malaria Test</SelectItem>
                  <SelectItem value="typhoid_test">Typhoid Test (Widal)</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              {errors.reportType && <p className="text-sm text-destructive">{errors.reportType.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Doctor's Notes or Symptoms (Optional)</Label>
              <Textarea 
                id="notes" 
                placeholder="e.g. Feeling tired lately, doctor recommended checking iron levels." 
                {...register("notes")}
                rows={3}
                data-testid="textarea-report-notes"
              />
            </div>

            <div className="space-y-2">
              <Label>File Upload (Image or PDF)</Label>
              <div className="border-2 border-dashed border-border rounded-lg p-8 flex flex-col items-center justify-center bg-muted/20 text-center hover:bg-muted/40 transition-colors cursor-pointer">
                <FileUp className="w-10 h-10 text-muted-foreground mb-4" />
                <p className="font-medium text-foreground mb-1">Click to upload or drag and drop</p>
                <p className="text-sm text-muted-foreground mb-4">SVG, PNG, JPG or PDF (max. 10MB)</p>
                <Input 
                  type="file" 
                  className="hidden" 
                  id="file-upload" 
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      setFile(e.target.files[0]);
                    }
                  }}
                  data-testid="input-report-file"
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => document.getElementById("file-upload")?.click()}
                >
                  Select File
                </Button>
                {file && <p className="mt-4 text-sm font-medium text-primary">Selected: {file.name}</p>}
              </div>
            </div>

            <div className="bg-primary/10 p-4 rounded-lg flex items-start gap-3">
              <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">
                Your health data is securely processed. We do not use your personal information for anything other than providing your analysis.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="ghost" onClick={() => setLocation("/dashboard")}>Cancel</Button>
              <Button 
                type="submit" 
                disabled={createReportMutation.isPending || !file}
                data-testid="button-submit-report"
              >
                {createReportMutation.isPending ? "Analyzing Report..." : "Upload & Analyze"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
