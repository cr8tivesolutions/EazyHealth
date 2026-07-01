import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  useGetDoctorConsultations,
  getGetDoctorConsultationsQueryKey,
  useUpdateDoctorConsultation,
  useGetDoctorConsultationReport,
  useGetDoctorNotifications,
  getGetDoctorNotificationsQueryKey,
  useMarkDoctorNotificationsRead,
  useGetDoctorProfile,
  getGetDoctorProfileQueryKey,
  useUpdateDoctorAvailability,
  type Consultation,
  type Notification,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Stethoscope, Video, FileText, Lock, Bell, CalendarPlus, Check, X, CalendarDays } from "lucide-react";

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

function statusBadgeClass(status: string) {
  switch (status) {
    case "confirmed": return "bg-primary/10 text-primary";
    case "completed": return "bg-blue-100 text-blue-700";
    case "cancelled": return "bg-muted text-muted-foreground";
    default: return "bg-amber-100 text-amber-700";
  }
}

export default function DoctorDashboard() {
  const { data: consultations, isLoading } = useGetDoctorConsultations({
    query: { queryKey: getGetDoctorConsultationsQueryKey() },
  });

  const list = consultations ?? [];
  const upcoming = list.filter((c) => c.status === "pending" || c.status === "confirmed").length;

  return (
    <div className="container mx-auto p-4 py-8 max-w-6xl">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <span className="bg-primary/10 text-primary p-2 rounded-lg">
              <Stethoscope className="w-6 h-6" />
            </span>
            Doctor Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage your assigned consultations and view shared patient reports.
          </p>
        </div>
        <NotificationsBell />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="bg-primary/10 p-4 rounded-full text-primary"><Video className="w-6 h-6" /></div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Total Consultations</p>
              <h3 className="text-2xl font-bold text-foreground">{list.length}</h3>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="bg-amber-100 p-4 rounded-full text-amber-700"><Video className="w-6 h-6" /></div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Upcoming / Pending</p>
              <h3 className="text-2xl font-bold text-foreground">{upcoming}</h3>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="bg-blue-100 p-4 rounded-full text-blue-600"><FileText className="w-6 h-6" /></div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Shared Reports</p>
              <h3 className="text-2xl font-bold text-foreground">
                {list.filter((c) => c.hasSharedReport).length}
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mb-8">
        <AvailabilityCard />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="w-5 h-5 text-primary" /> My Consultations
          </CardTitle>
          <CardDescription>Confirm bookings, set meeting links, and mark visits complete.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : list.length > 0 ? (
            <ConsultationsTable consultations={list} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No consultations assigned to you yet.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AvailabilityCard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: doctor, isLoading } = useGetDoctorProfile({
    query: { queryKey: getGetDoctorProfileQueryKey() },
  });
  const updateAvailability = useUpdateDoctorAvailability();
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (doctor) setSelected(doctor.availableDays ?? []);
  }, [doctor?.id, doctor?.availableDays?.join(",")]);

  const toggle = (day: string, checked: boolean) => {
    setSelected((prev) =>
      checked ? [...prev, day] : prev.filter((d) => d !== day),
    );
  };

  const handleSave = () => {
    const availableDays = WEEKDAYS.filter((d) => selected.includes(d));
    updateAvailability.mutate(
      { data: { availableDays } },
      {
        onSuccess: () => {
          toast({ title: "Availability updated" });
          queryClient.invalidateQueries({ queryKey: getGetDoctorProfileQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Failed to update availability",
            description: err?.data?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" /> My Availability
        </CardTitle>
        <CardDescription>
          Choose the weekdays you accept consultations. Patients can only book on these days.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : !doctor ? (
          <div className="text-sm text-muted-foreground">
            No doctor profile is linked to your account yet.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {WEEKDAYS.map((day) => (
                <label
                  key={day}
                  className="flex items-center gap-2 rounded-md border p-3 cursor-pointer hover:bg-muted/50"
                  data-testid={`availability-day-${day}`}
                >
                  <Checkbox
                    checked={selected.includes(day)}
                    onCheckedChange={(v) => toggle(day, v === true)}
                    data-testid={`checkbox-day-${day}`}
                  />
                  <span className="text-sm">{day}</span>
                </label>
              ))}
            </div>
            {selected.length === 0 && (
              <p className="text-sm text-muted-foreground">
                With no days selected, patients can book you on any day.
              </p>
            )}
            <div className="flex justify-end">
              <Button
                onClick={handleSave}
                disabled={updateAvailability.isPending}
                data-testid="button-save-availability"
              >
                {updateAvailability.isPending ? "Saving..." : "Save availability"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ConsultationsTable({ consultations }: { consultations: Consultation[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const quickUpdate = useUpdateDoctorConsultation();
  const [pendingAction, setPendingAction] = useState<number | null>(null);
  const [managing, setManaging] = useState<Consultation | null>(null);
  const [viewingReport, setViewingReport] = useState<Consultation | null>(null);

  const handleQuickStatus = (c: Consultation, status: "confirmed" | "cancelled") => {
    setPendingAction(c.id);
    quickUpdate.mutate(
      { id: c.id, data: { status } },
      {
        onSuccess: () => {
          toast({
            title: status === "confirmed" ? "Consultation accepted" : "Consultation declined",
          });
          queryClient.invalidateQueries({ queryKey: getGetDoctorConsultationsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Failed to update",
            description: err?.data?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
        onSettled: () => setPendingAction(null),
      },
    );
  };

  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Scheduled</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {consultations.map((c) => (
              <TableRow key={c.id} data-testid={`row-doctor-consultation-${c.id}`}>
                <TableCell>
                  <div className="font-medium">{c.patientName ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{c.patientEmail}</div>
                </TableCell>
                <TableCell className="text-sm">
                  {format(new Date(c.scheduledAt), "MMM d, yyyy")}
                  <div className="text-xs text-muted-foreground">
                    {format(new Date(c.scheduledAt), "h:mm a")} • {c.durationMinutes} min
                  </div>
                </TableCell>
                <TableCell className="max-w-xs">
                  <span className="text-sm text-muted-foreground line-clamp-2">{c.reason}</span>
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(c.status)}`}>
                    {c.status}
                  </span>
                </TableCell>
                <TableCell className="text-right space-x-2 whitespace-nowrap">
                  {c.hasSharedReport && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setViewingReport(c)}
                      data-testid={`button-view-report-${c.id}`}
                    >
                      <FileText className="w-4 h-4 mr-1" /> Report
                    </Button>
                  )}
                  {c.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleQuickStatus(c, "confirmed")}
                        disabled={pendingAction === c.id}
                        data-testid={`button-accept-doctor-${c.id}`}
                      >
                        <Check className="w-4 h-4 mr-1" /> Accept
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleQuickStatus(c, "cancelled")}
                        disabled={pendingAction === c.id}
                        data-testid={`button-decline-doctor-${c.id}`}
                      >
                        <X className="w-4 h-4 mr-1" /> Decline
                      </Button>
                    </>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setManaging(c)}
                    data-testid={`button-manage-doctor-${c.id}`}
                  >
                    Manage
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ManageDialog consultation={managing} onClose={() => setManaging(null)} />
      <ReportDialog consultation={viewingReport} onClose={() => setViewingReport(null)} />
    </>
  );
}

function ManageDialog({
  consultation,
  onClose,
}: {
  consultation: Consultation | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateMutation = useUpdateDoctorConsultation();
  const [status, setStatus] = useState("pending");
  const [meetingLink, setMeetingLink] = useState("");

  useEffect(() => {
    if (consultation) {
      setStatus(consultation.status);
      setMeetingLink(consultation.meetingLink ?? "");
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
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Consultation updated" });
          queryClient.invalidateQueries({ queryKey: getGetDoctorConsultationsQueryKey() });
          onClose();
        },
        onError: (err: any) => {
          toast({
            title: "Failed to update",
            description: err?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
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
                {consultation.patientName} •{" "}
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
                  <SelectTrigger data-testid="select-doctor-status">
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
                  data-testid="input-doctor-meeting-link"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={onClose}>Cancel</Button>
                <Button
                  onClick={handleSave}
                  disabled={updateMutation.isPending}
                  data-testid="button-save-doctor-consultation"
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

function ReportDialog({
  consultation,
  onClose,
}: {
  consultation: Consultation | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!consultation} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[600px]">
        {consultation && <ReportContent consultationId={consultation.id} />}
      </DialogContent>
    </Dialog>
  );
}

function ReportContent({ consultationId }: { consultationId: number }) {
  const { data: report, isLoading, error } = useGetDoctorConsultationReport(consultationId);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" /> Shared report
        </DialogTitle>
        <DialogDescription>
          Shared by the patient for this consultation only.
        </DialogDescription>
      </DialogHeader>

      <div className="pt-2">
        {isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : error || !report ? (
          <div className="flex flex-col items-center text-center py-8 text-muted-foreground">
            <Lock className="w-8 h-8 mb-2" />
            <p>This report is no longer accessible. Consent may have been revoked.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-lg">{report.title}</h3>
              <p className="text-sm text-muted-foreground uppercase tracking-wide">
                {report.reportType.replace("_", " ")}
              </p>
            </div>
            {report.notes && (
              <div className="bg-muted/50 rounded-md p-3 text-sm">
                <span className="font-medium">Notes:</span> {report.notes}
              </div>
            )}
            {report.analysisResult && (
              <div className="border rounded-md p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">AI analysis</span>
                  <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                    {report.analysisResult.riskLevel} risk
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{report.analysisResult.summary}</p>
              </div>
            )}
            {report.fileUrl && (
              <Button variant="outline" asChild>
                <a href={report.fileUrl} target="_blank" rel="noopener noreferrer">
                  Open attached file
                </a>
              </Button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function notificationIcon(type: Notification["type"]) {
  switch (type) {
    case "report_shared":
      return <FileText className="w-4 h-4 text-blue-600" />;
    case "consultation_booked":
    default:
      return <CalendarPlus className="w-4 h-4 text-primary" />;
  }
}

function NotificationsBell() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useGetDoctorNotifications({
    query: {
      queryKey: getGetDoctorNotificationsQueryKey(),
      refetchInterval: 30000,
    },
  });

  const markRead = useMarkDoctorNotificationsRead();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return;
    markRead.mutate(
      { data: { ids: null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetDoctorNotificationsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Couldn't update notifications",
            description: err?.data?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="relative shrink-0"
          aria-label="Notifications"
          data-testid="button-notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <Badge
              className="absolute -top-2 -right-2 h-5 min-w-5 justify-center rounded-full px-1 text-xs"
              variant="destructive"
              data-testid="badge-unread-count"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b p-3">
          <div className="font-semibold text-sm">Notifications</div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markRead.isPending}
            data-testid="button-mark-all-read"
          >
            <Check className="w-3.5 h-3.5 mr-1" /> Mark all read
          </Button>
        </div>
        <ScrollArea className="max-h-80">
          {isLoading ? (
            <div className="p-4 space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center text-center py-10 px-4 text-muted-foreground">
              <Bell className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-sm">You're all caught up.</p>
            </div>
          ) : (
            <ul className="divide-y">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`flex gap-3 p-3 ${n.isRead ? "" : "bg-primary/5"}`}
                  data-testid={`notification-${n.id}`}
                >
                  <div className="mt-0.5 shrink-0">{notificationIcon(n.type)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {format(new Date(n.createdAt), "MMM d, h:mm a")}
                    </p>
                  </div>
                  {!n.isRead && (
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="unread" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
