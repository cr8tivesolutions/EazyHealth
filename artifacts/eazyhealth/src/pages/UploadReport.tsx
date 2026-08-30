import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function UploadReport() {
  return (
    <div className="container mx-auto p-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Medical reports</h1>
      <Card>
        <CardHeader>
          <CardTitle>Upload and analysis unavailable</CardTitle>
          <CardDescription>This feature is not ready. No file can be uploaded or analysed here.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>Earlier demonstration findings were not based on your document and must not be used for health decisions. They are no longer displayed.</p>
          <p>Keep your original report and discuss it with a qualified health professional. Existing records in this app are not medical interpretations.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild><Link href="/reports">View existing records</Link></Button>
            <Button variant="outline" asChild><Link href="/dashboard">Back to dashboard</Link></Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
