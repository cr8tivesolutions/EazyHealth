import { useEffect, useState } from "react";
import {
  useGetAdminStats,
  getGetAdminStatsQueryKey,
  useGetAdminUsers,
  getGetAdminUsersQueryKey,
  useGetAdminReports,
  getGetAdminReportsQueryKey,
  useGetAdminConsultations,
  getGetAdminConsultationsQueryKey,
  useUpdateAdminConsultation,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, FileText, MapPin, Pill, Activity, Video } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, Cell } from "recharts";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function Admin() {
  const { data: stats, isLoading: isLoadingStats } = useGetAdminStats({
    query: { queryKey: getGetAdminStatsQueryKey() }
  });
  
  const { data: users, isLoading: isLoadingUsers } = useGetAdminUsers({
    query: { queryKey: getGetAdminUsersQueryKey() }
  });
  
  const { data: reports, isLoading: isLoadingReports } = useGetAdminReports({
    query: { queryKey: getGetAdminReportsQueryKey() }
  });

  const { data: consultations, isLoading: isLoadingConsultations } = useGetAdminConsultations({
    query: { queryKey: getGetAdminConsultationsQueryKey() }
  });

  const chartColors = ['#2ECC71', '#F6AD55', '#1A7340', '#718096', '#1A202C', '#3182ce'];

  return (
    <div className="container mx-auto p-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
          <Activity className="w-8 h-8 text-primary" /> Admin Dashboard
        </h1>
        <p className="text-muted-foreground mt-1">Platform metrics and user management.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {isLoadingStats ? (
          Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)
        ) : stats ? (
          <>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-primary/10 p-4 rounded-full text-primary"><Users className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalUsers}</h3>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-blue-100 p-4 rounded-full text-blue-600"><FileText className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Reports Analyzed</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalReports}</h3>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-accent/20 p-4 rounded-full text-accent-foreground"><MapPin className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Pharmacies</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalPharmacies}</h3>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-purple-100 p-4 rounded-full text-purple-600"><Pill className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Active Reminders</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalReminders}</h3>
                </div>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        {/* Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Reports by Type</CardTitle>
            <CardDescription>Distribution of medical report types uploaded</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {isLoadingStats ? (
              <Skeleton className="w-full h-full" />
            ) : stats?.reportsByType && stats.reportsByType.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.reportsByType.map(item => ({
                  name: item.type.replace("_", " ").toUpperCase(),
                  count: item.count
                }))} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#718096' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#718096' }} tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {stats.reportsByType.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">No data available</div>
            )}
          </CardContent>
        </Card>

        {/* Recent Users */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Users</CardTitle>
            <CardDescription>Latest registrations</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingUsers ? (
              <div className="space-y-4">
                {[1,2,3,4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : users ? (
              <div className="space-y-4">
                {users.slice(0, 5).map(user => (
                  <div key={user.id} className="flex justify-between items-center border-b border-border pb-3 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-sm text-foreground">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                      {format(new Date(user.createdAt), "MMM d")}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Consultations Table */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="w-5 h-5 text-primary" />
            Consultation Requests
          </CardTitle>
          <CardDescription>
            Confirm bookings and share meeting links with patients
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingConsultations ? (
            <Skeleton className="h-48 w-full" />
          ) : consultations && consultations.length > 0 ? (
            <ConsultationsTable consultations={consultations} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No consultation requests yet.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reports Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Reports Platform-Wide</CardTitle>
          <CardDescription>Latest medical documents processed by EazyHealth</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingReports ? (
            <Skeleton className="h-64 w-full" />
          ) : reports && reports.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Risk Level</TableHead>
                    <TableHead>User ID</TableHead>
                    <TableHead className="text-right">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.slice(0, 10).map((report) => (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium">{report.title}</TableCell>
                      <TableCell className="uppercase text-xs tracking-wider">{report.reportType.replace("_", " ")}</TableCell>
                      <TableCell>
                        {report.analysisResult ? (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            report.analysisResult.riskLevel === 'high' ? 'bg-destructive/10 text-destructive' :
                            report.analysisResult.riskLevel === 'moderate' ? 'bg-accent/20 text-accent-foreground' :
                            'bg-primary/10 text-primary'
                          }`}>
                            {report.analysisResult.riskLevel}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">Pending</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">#{report.userId}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {format(new Date(report.createdAt), "MMM d, yyyy")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
             <div className="text-center py-8 text-muted-foreground">No reports found on the platform.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

type AdminConsultation = {
  id: number;
  status: string;
  scheduledAt: string;
  durationMinutes: number;
  reason: string;
  meetingLink?: string | null;
  adminNotes?: string | null;
  patientName?: string | null;
  patientEmail?: string | null;
  doctor?: { name: string; specialty: string } | null;
};

function statusBadgeClass(status: string) {
  switch (status) {
    case "confirmed": return "bg-primary/10 text-primary";
    case "completed": return "bg-blue-100 text-blue-700";
    case "cancelled": return "bg-muted text-muted-foreground";
    default: return "bg-amber-100 text-amber-700";
  }
}

function ConsultationsTable({ consultations }: { consultations: AdminConsultation[] }) {
  const [editing, setEditing] = useState<AdminConsultation | null>(null);

  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Scheduled</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {consultations.map((c) => (
              <TableRow key={c.id} data-testid={`row-consultation-${c.id}`}>
                <TableCell>
                  <div className="font-medium">{c.patientName ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{c.patientEmail}</div>
                </TableCell>
                <TableCell>
                  <div className="font-medium">{c.doctor?.name ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{c.doctor?.specialty}</div>
                </TableCell>
                <TableCell className="text-sm">
                  {format(new Date(c.scheduledAt), "MMM d, yyyy")}
                  <div className="text-xs text-muted-foreground">
                    {format(new Date(c.scheduledAt), "h:mm a")} • {c.durationMinutes} min
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(c.status)}`}>
                    {c.status}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(c)}
                    data-testid={`button-manage-${c.id}`}
                  >
                    Manage
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ConsultationEditDialog
        consultation={editing}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function ConsultationEditDialog({
  consultation,
  onClose,
}: {
  consultation: AdminConsultation | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateMutation = useUpdateAdminConsultation();
  const [status, setStatus] = useState("pending");
  const [meetingLink, setMeetingLink] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  useEffect(() => {
    if (consultation) {
      setStatus(consultation.status);
      setMeetingLink(consultation.meetingLink ?? "");
      setAdminNotes(consultation.adminNotes ?? "");
    }
  }, [consultation?.id]);

  const handleSave = () => {
    if (!consultation) return;
    updateMutation.mutate(
      {
        id: consultation.id,
        data: {
          status: status as any,
          meetingLink: meetingLink.trim() || null,
          adminNotes: adminNotes.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Consultation updated" });
          queryClient.invalidateQueries({ queryKey: getGetAdminConsultationsQueryKey() });
          onClose();
        },
        onError: () => {
          toast({ title: "Failed to update consultation", variant: "destructive" });
        },
      }
    );
  };

  return (
    <Dialog open={!!consultation} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px]">
        {consultation && (
          <>
            <DialogHeader>
              <DialogTitle>Manage consultation #{consultation.id}</DialogTitle>
              <DialogDescription>
                {consultation.patientName} → {consultation.doctor?.name} •{" "}
                {format(new Date(consultation.scheduledAt), "MMM d 'at' h:mm a")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 pt-2">
              <div className="bg-muted/50 rounded-md p-3 text-sm">
                <span className="font-medium">Reason:</span> {consultation.reason}
              </div>

              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger data-testid="select-admin-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="meetingLink">Meeting link</Label>
                <Input
                  id="meetingLink"
                  placeholder="https://meet.google.com/..."
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  data-testid="input-meeting-link"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="adminNotes">Notes for patient</Label>
                <Textarea
                  id="adminNotes"
                  placeholder="Optional message visible to the patient..."
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  data-testid="textarea-admin-notes"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={onClose}>Cancel</Button>
                <Button
                  onClick={handleSave}
                  disabled={updateMutation.isPending}
                  data-testid="button-save-consultation"
                >
                  {updateMutation.isPending ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
