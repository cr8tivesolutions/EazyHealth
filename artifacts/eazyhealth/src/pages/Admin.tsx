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
  useUpdateUserRole,
  useResetUserPassword,
  useGetAdminDoctors,
  getGetAdminDoctorsQueryKey,
  useCreateAdminDoctor,
  useUpdateAdminDoctor,
  useGetAdminPharmacies,
  getGetAdminPharmaciesQueryKey,
  useCreateAdminPharmacy,
  useUpdateAdminPharmacy,
  type User,
  type Doctor,
  type Pharmacy,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, FileText, MapPin, Pill, Activity, Video, Stethoscope, Store, Plus, KeyRound, Copy } from "lucide-react";
import { Switch } from "@/components/ui/switch";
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
  DialogTrigger,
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

  const { data: doctors, isLoading: isLoadingDoctors } = useGetAdminDoctors({
    query: { queryKey: getGetAdminDoctorsQueryKey() }
  });

  const { data: pharmacies, isLoading: isLoadingPharmacies } = useGetAdminPharmacies({
    query: { queryKey: getGetAdminPharmaciesQueryKey() }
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

      {/* User Management */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" /> User Management
          </CardTitle>
          <CardDescription>Assign roles to grant provider or admin access.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingUsers ? (
            <Skeleton className="h-64 w-full" />
          ) : users && users.length > 0 ? (
            <UsersTable users={users} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">No users found.</div>
          )}
        </CardContent>
      </Card>

      {/* Doctors Management */}
      <Card className="mb-8">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" /> Doctors
            </CardTitle>
            <CardDescription>Manage doctor profiles and link them to user accounts.</CardDescription>
          </div>
          <DoctorFormDialog
            trigger={
              <Button size="sm" data-testid="button-add-doctor">
                <Plus className="w-4 h-4 mr-1" /> Add doctor
              </Button>
            }
          />
        </CardHeader>
        <CardContent>
          {isLoadingDoctors ? (
            <Skeleton className="h-48 w-full" />
          ) : doctors && doctors.length > 0 ? (
            <DoctorsTable doctors={doctors} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">No doctors yet.</div>
          )}
        </CardContent>
      </Card>

      {/* Pharmacies Management */}
      <Card className="mb-8">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Store className="w-5 h-5 text-primary" /> Pharmacies
            </CardTitle>
            <CardDescription>Manage pharmacy listings and link them to user accounts.</CardDescription>
          </div>
          <PharmacyFormDialog
            trigger={
              <Button size="sm" data-testid="button-add-pharmacy">
                <Plus className="w-4 h-4 mr-1" /> Add pharmacy
              </Button>
            }
          />
        </CardHeader>
        <CardContent>
          {isLoadingPharmacies ? (
            <Skeleton className="h-48 w-full" />
          ) : pharmacies && pharmacies.length > 0 ? (
            <PharmaciesTable pharmacies={pharmacies} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">No pharmacies yet.</div>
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

const ROLE_LABELS: Record<string, string> = {
  patient: "Patient",
  doctor: "Doctor",
  pharmacy: "Pharmacy",
  admin: "Admin",
};

function UsersTable({ users }: { users: User[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateRole = useUpdateUserRole();
  const resetPassword = useResetUserPassword();
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [resetResult, setResetResult] = useState<{ user: User; temporaryPassword: string } | null>(null);

  const handleResetPassword = (user: User) => {
    setPendingId(user.id);
    resetPassword.mutate(
      { id: user.id },
      {
        onSuccess: (res) => {
          setResetResult({ user, temporaryPassword: res.temporaryPassword });
        },
        onError: (err: any) => {
          toast({
            title: "Failed to reset password",
            description: err?.data?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
        onSettled: () => setPendingId(null),
      },
    );
  };

  const handleRoleChange = (user: User, role: string) => {
    if (role === user.role) return;
    setPendingId(user.id);
    updateRole.mutate(
      { id: user.id, data: { role: role as any } },
      {
        onSuccess: () => {
          toast({ title: "Role updated", description: `${user.name} is now ${ROLE_LABELS[role]}.` });
          queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Failed to update role",
            description: err?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
        onSettled: () => setPendingId(null),
      },
    );
  };

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead className="w-44">Role</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
              <TableCell className="font-medium">{user.name}</TableCell>
              <TableCell className="text-muted-foreground">{user.email}</TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {format(new Date(user.createdAt), "MMM d, yyyy")}
              </TableCell>
              <TableCell>
                <Select
                  value={user.role}
                  onValueChange={(v) => handleRoleChange(user, v)}
                  disabled={pendingId === user.id}
                >
                  <SelectTrigger data-testid={`select-role-${user.id}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="patient">Patient</SelectItem>
                    <SelectItem value="doctor">Doctor</SelectItem>
                    <SelectItem value="pharmacy">Pharmacy</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleResetPassword(user)}
                  disabled={pendingId === user.id}
                  data-testid={`button-reset-password-${user.id}`}
                >
                  <KeyRound className="w-4 h-4 mr-1" /> Reset password
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ResetPasswordResultDialog
        result={resetResult}
        onClose={() => setResetResult(null)}
      />
    </div>
  );
}

function ResetPasswordResultDialog({
  result,
  onClose,
}: {
  result: { user: User; temporaryPassword: string } | null;
  onClose: () => void;
}) {
  const { toast } = useToast();

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.temporaryPassword);
      toast({ title: "Copied to clipboard" });
    } catch {
      toast({ title: "Couldn't copy", variant: "destructive" });
    }
  };

  return (
    <Dialog open={!!result} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        {result && (
          <>
            <DialogHeader>
              <DialogTitle>Temporary password generated</DialogTitle>
              <DialogDescription>
                Share this one-time password with {result.user.name} ({result.user.email}).
                They should log in and change it. It won't be shown again.
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-2 pt-2">
              <code
                className="flex-1 rounded-md bg-muted px-3 py-2 font-mono text-sm"
                data-testid="text-temporary-password"
              >
                {result.temporaryPassword}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopy}
                aria-label="Copy password"
                data-testid="button-copy-password"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DoctorsTable({ doctors }: { doctors: Doctor[] }) {
  const [editing, setEditing] = useState<Doctor | null>(null);
  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Linked user</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {doctors.map((d) => (
              <TableRow key={d.id} data-testid={`row-doctor-${d.id}`}>
                <TableCell className="font-medium">{d.name}</TableCell>
                <TableCell>{d.specialty}</TableCell>
                <TableCell className="text-muted-foreground">
                  {d.userId ? `#${d.userId}` : "—"}
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${d.isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                    {d.isActive ? "Active" : "Inactive"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="outline" size="sm" onClick={() => setEditing(d)} data-testid={`button-edit-doctor-${d.id}`}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <DoctorFormDialog doctor={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
    </>
  );
}

function DoctorFormDialog({
  doctor,
  trigger,
  open,
  onOpenChange,
}: {
  doctor?: Doctor | null;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createMutation = useCreateAdminDoctor();
  const updateMutation = useUpdateAdminDoctor();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const [form, setForm] = useState({
    name: "", specialty: "", bio: "", yearsExperience: "0", consultationFee: "0",
    languages: "", availableDays: "", userId: "", isActive: true,
  });

  useEffect(() => {
    if (isOpen) {
      setForm({
        name: doctor?.name ?? "",
        specialty: doctor?.specialty ?? "",
        bio: doctor?.bio ?? "",
        yearsExperience: String(doctor?.yearsExperience ?? 0),
        consultationFee: String(doctor?.consultationFee ?? 0),
        languages: (doctor?.languages ?? []).join(", "),
        availableDays: (doctor?.availableDays ?? []).join(", "),
        userId: doctor?.userId ? String(doctor.userId) : "",
        isActive: doctor?.isActive ?? true,
      });
    }
  }, [isOpen, doctor?.id]);

  const handleSave = () => {
    const body = {
      name: form.name.trim(),
      specialty: form.specialty.trim(),
      bio: form.bio.trim(),
      yearsExperience: parseInt(form.yearsExperience, 10) || 0,
      consultationFee: parseInt(form.consultationFee, 10) || 0,
      languages: form.languages.split(",").map((s) => s.trim()).filter(Boolean),
      availableDays: form.availableDays.split(",").map((s) => s.trim()).filter(Boolean),
      userId: form.userId.trim() ? parseInt(form.userId, 10) : null,
      isActive: form.isActive,
    };
    const onDone = {
      onSuccess: () => {
        toast({ title: doctor ? "Doctor updated" : "Doctor created" });
        queryClient.invalidateQueries({ queryKey: getGetAdminDoctorsQueryKey() });
        setOpen(false);
      },
      onError: (err: any) => {
        toast({
          title: "Failed to save doctor",
          description: err?.error ?? err?.message ?? "Please try again.",
          variant: "destructive",
        });
      },
    };
    if (doctor) {
      updateMutation.mutate({ id: doctor.id, data: body }, onDone);
    } else {
      createMutation.mutate({ data: body }, onDone);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{doctor ? "Edit doctor" : "Add doctor"}</DialogTitle>
          <DialogDescription>Doctor profiles appear in the patient directory.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-doctor-name" />
            </div>
            <div className="space-y-2">
              <Label>Specialty</Label>
              <Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} data-testid="input-doctor-specialty" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Bio</Label>
            <Textarea rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} data-testid="input-doctor-bio" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Years experience</Label>
              <Input type="number" value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} data-testid="input-doctor-years" />
            </div>
            <div className="space-y-2">
              <Label>Consultation fee (₦)</Label>
              <Input type="number" value={form.consultationFee} onChange={(e) => setForm({ ...form, consultationFee: e.target.value })} data-testid="input-doctor-fee" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Languages (comma separated)</Label>
            <Input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} placeholder="English, Yoruba" data-testid="input-doctor-languages" />
          </div>
          <div className="space-y-2">
            <Label>Available days (comma separated)</Label>
            <Input value={form.availableDays} onChange={(e) => setForm({ ...form, availableDays: e.target.value })} placeholder="Monday, Tuesday" data-testid="input-doctor-days" />
          </div>
          <div className="space-y-2">
            <Label>Linked user ID (optional)</Label>
            <Input value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })} placeholder="e.g. 12" data-testid="input-doctor-userid" />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <Label>Active</Label>
            <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} data-testid="switch-doctor-active" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={isPending} data-testid="button-save-doctor">
              {isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PharmaciesTable({ pharmacies }: { pharmacies: Pharmacy[] }) {
  const [editing, setEditing] = useState<Pharmacy | null>(null);
  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Linked user</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pharmacies.map((p) => (
              <TableRow key={p.id} data-testid={`row-pharmacy-${p.id}`}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-muted-foreground">{p.city}, {p.state}</TableCell>
                <TableCell className="text-muted-foreground">{p.userId ? `#${p.userId}` : "—"}</TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${p.isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                    {p.isActive ? "Active" : "Inactive"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="outline" size="sm" onClick={() => setEditing(p)} data-testid={`button-edit-pharmacy-${p.id}`}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <PharmacyFormDialog pharmacy={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
    </>
  );
}

function PharmacyFormDialog({
  pharmacy,
  trigger,
  open,
  onOpenChange,
}: {
  pharmacy?: Pharmacy | null;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createMutation = useCreateAdminPharmacy();
  const updateMutation = useUpdateAdminPharmacy();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const [form, setForm] = useState({
    name: "", city: "", state: "", address: "", phone: "", openHours: "",
    isOpen24h: false, userId: "", isActive: true,
  });

  useEffect(() => {
    if (isOpen) {
      setForm({
        name: pharmacy?.name ?? "",
        city: pharmacy?.city ?? "",
        state: pharmacy?.state ?? "",
        address: pharmacy?.address ?? "",
        phone: pharmacy?.phone ?? "",
        openHours: pharmacy?.openHours ?? "",
        isOpen24h: pharmacy?.isOpen24h ?? false,
        userId: pharmacy?.userId ? String(pharmacy.userId) : "",
        isActive: pharmacy?.isActive ?? true,
      });
    }
  }, [isOpen, pharmacy?.id]);

  const handleSave = () => {
    const body = {
      name: form.name.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      address: form.address.trim(),
      phone: form.phone.trim() || null,
      openHours: form.openHours.trim() || null,
      isOpen24h: form.isOpen24h,
      userId: form.userId.trim() ? parseInt(form.userId, 10) : null,
      isActive: form.isActive,
    };
    const onDone = {
      onSuccess: () => {
        toast({ title: pharmacy ? "Pharmacy updated" : "Pharmacy created" });
        queryClient.invalidateQueries({ queryKey: getGetAdminPharmaciesQueryKey() });
        setOpen(false);
      },
      onError: (err: any) => {
        toast({
          title: "Failed to save pharmacy",
          description: err?.error ?? err?.message ?? "Please try again.",
          variant: "destructive",
        });
      },
    };
    if (pharmacy) {
      updateMutation.mutate({ id: pharmacy.id, data: body }, onDone);
    } else {
      createMutation.mutate({ data: body }, onDone);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pharmacy ? "Edit pharmacy" : "Add pharmacy"}</DialogTitle>
          <DialogDescription>Pharmacies appear in the patient pharmacy finder.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-pharmacy-name" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>City</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} data-testid="input-pharmacy-city" />
            </div>
            <div className="space-y-2">
              <Label>State</Label>
              <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} data-testid="input-pharmacy-state" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Address</Label>
            <Textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} data-testid="input-pharmacy-address-admin" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} data-testid="input-pharmacy-phone-admin" />
            </div>
            <div className="space-y-2">
              <Label>Open hours</Label>
              <Input value={form.openHours} onChange={(e) => setForm({ ...form, openHours: e.target.value })} data-testid="input-pharmacy-hours-admin" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Linked user ID (optional)</Label>
            <Input value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })} placeholder="e.g. 12" data-testid="input-pharmacy-userid" />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <Label>Open 24 hours</Label>
            <Switch checked={form.isOpen24h} onCheckedChange={(v) => setForm({ ...form, isOpen24h: v })} data-testid="switch-pharmacy-24h-admin" />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <Label>Active</Label>
            <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} data-testid="switch-pharmacy-active" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={isPending} data-testid="button-save-pharmacy-admin">
              {isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
