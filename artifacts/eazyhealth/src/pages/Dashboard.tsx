import { Link } from "wouter";
import {
  useGetReports,
  getGetReportsQueryKey,
  useGetReminders,
  getGetRemindersQueryKey,
  useGetConsultations,
  getGetConsultationsQueryKey,
  useGetPatientNotifications,
  getGetPatientNotificationsQueryKey,
  useMarkPatientNotificationsRead,
} from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { NotificationsBell } from "@/components/NotificationsBell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, MapPin, Pill, Activity, Calendar, FileUp, Video, Stethoscope } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: reports, isLoading: isLoadingReports } = useGetReports({
    query: { queryKey: getGetReportsQueryKey() }
  });
  const { data: reminders, isLoading: isLoadingReminders } = useGetReminders({
    query: { queryKey: getGetRemindersQueryKey() }
  });
  const { data: consultations } = useGetConsultations({
    query: { queryKey: getGetConsultationsQueryKey() }
  });
  const { data: notifications, isLoading: isLoadingNotifications } = useGetPatientNotifications({
    query: {
      queryKey: getGetPatientNotificationsQueryKey(),
      refetchInterval: 30000,
    },
  });
  const markNotificationsRead = useMarkPatientNotificationsRead();

  const recentReports = reports?.slice(0, 3) || [];
  const activeReminders = reminders?.filter(r => r.isActive).slice(0, 3) || [];
  const upcomingConsultations = (consultations || [])
    .filter(c => c.status !== "cancelled" && c.status !== "completed" && new Date(c.scheduledAt).getTime() > Date.now())
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .slice(0, 2);

  return (
    <div className="container mx-auto p-4 py-8 max-w-5xl">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            Hello, {user?.name.split(" ")[0]} <span className="inline-block animate-bounce">👋</span>
          </h1>
          <p className="text-muted-foreground mt-1">Here is an overview of your health.</p>
        </div>
        <NotificationsBell
          data={notifications}
          isLoading={isLoadingNotifications}
          queryKey={getGetPatientNotificationsQueryKey()}
          markRead={markNotificationsRead}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="bg-primary/5 hover:bg-primary/10 transition-colors border-primary/20">
          <CardContent className="p-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="p-3 bg-white rounded-full shadow-sm">
                <FileUp className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Upload Report</h3>
                <p className="text-sm text-muted-foreground mb-4">Analyze lab results instantly</p>
                <Button size="sm" asChild data-testid="button-upload-report">
                  <Link href="/upload">Upload Now</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-accent/10 hover:bg-accent/20 transition-colors border-accent/20">
          <CardContent className="p-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="p-3 bg-white rounded-full shadow-sm">
                <MapPin className="w-6 h-6 text-accent" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Find Pharmacy</h3>
                <p className="text-sm text-muted-foreground mb-4">Locate a trusted pharmacy near you</p>
                <Button size="sm" variant="outline" className="border-accent bg-white hover:bg-accent/10 text-[#0a0a0a]" asChild data-testid="button-find-pharmacy">
                  <Link href="/pharmacies">Search Pharmacies</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-emerald-50 hover:bg-emerald-100 transition-colors border-emerald-100">
          <CardContent className="p-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="p-3 bg-white rounded-full shadow-sm">
                <Video className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Talk to a Doctor</h3>
                <p className="text-sm text-muted-foreground mb-4">Request a virtual consultation</p>
                <Button size="sm" variant="outline" className="border-emerald-200 text-emerald-700 bg-white hover:bg-emerald-50" asChild data-testid="button-talk-to-doctor">
                  <Link href="/doctors">Find a Doctor</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-blue-50 hover:bg-blue-100 transition-colors border-blue-100">
          <CardContent className="p-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="p-3 bg-white rounded-full shadow-sm">
                <Pill className="w-6 h-6 text-blue-500" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Set Reminder</h3>
                <p className="text-sm text-muted-foreground mb-4">Never miss your medications</p>
                <Button size="sm" variant="outline" className="border-blue-200 text-blue-600 bg-white hover:bg-blue-50" asChild data-testid="button-set-reminder">
                  <Link href="/reminders">Manage Reminders</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming consultations strip */}
      {upcomingConsultations.length > 0 && (
        <Card className="mb-8 border-primary/20 bg-primary/5">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" />
              Upcoming Consultations
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/consultations">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {upcomingConsultations.map(c => (
              <div key={c.id} className="bg-white rounded-lg border p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{c.doctor?.name ?? "Doctor"}</p>
                  <p className="text-xs text-primary truncate">{c.doctor?.specialty}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(new Date(c.scheduledAt), "EEE, MMM d • h:mm a")}
                  </p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${
                  c.status === "confirmed" ? "bg-primary/10 text-primary" : "bg-amber-100 text-amber-700"
                }`}>
                  {c.status === "confirmed" ? "Confirmed" : "Pending"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Recent Reports */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-xl flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary" />
                Recent Reports
              </CardTitle>
              <CardDescription>Your latest analyzed medical records</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/reports">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoadingReports ? (
              <div className="space-y-4 mt-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : recentReports.length > 0 ? (
              <div className="space-y-4 mt-4">
                {recentReports.map(report => (
                  <Link href={`/reports/${report.id}`} key={report.id}>
                    <div className="p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-md">
                          <FileText className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{report.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(report.createdAt), "MMM d, yyyy")} • {report.reportType.replace("_", " ")}
                          </p>
                        </div>
                      </div>
                      {report.analysisResult && (
                        <div className={`text-xs px-2 py-1 rounded-full ${
                          report.analysisResult.riskLevel === 'high' ? 'bg-destructive/10 text-destructive' :
                          report.analysisResult.riskLevel === 'moderate' ? 'bg-accent/20 text-accent-foreground' :
                          'bg-primary/10 text-primary'
                        }`}>
                          {report.analysisResult.riskLevel.charAt(0).toUpperCase() + report.analysisResult.riskLevel.slice(1)} Risk
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto text-muted mb-3" />
                <p>No reports uploaded yet.</p>
                <Button variant="link" asChild className="mt-2 text-primary">
                  <Link href="/upload">Upload your first report</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Active Reminders */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-xl flex items-center gap-2">
                <Calendar className="w-5 h-5 text-accent" />
                Active Reminders
              </CardTitle>
              <CardDescription>Your upcoming medication schedule</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/reminders">Manage All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoadingReminders ? (
              <div className="space-y-4 mt-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : activeReminders.length > 0 ? (
              <div className="space-y-4 mt-4">
                {activeReminders.map(reminder => (
                  <div key={reminder.id} className="p-3 rounded-lg border border-l-4 border-l-accent flex items-center justify-between bg-white">
                    <div>
                      <p className="font-semibold text-foreground">{reminder.medicationName}</p>
                      <p className="text-sm text-muted-foreground">
                        {reminder.dosage} • {reminder.frequency.replace(/_/g, " ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-foreground">
                        {reminder.reminderTime}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Pill className="w-12 h-12 mx-auto text-muted mb-3" />
                <p>No active reminders right now.</p>
                <Button variant="link" asChild className="mt-2 text-primary">
                  <Link href="/reminders">Add a medication reminder</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
