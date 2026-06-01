import { Link } from "wouter";
import { format } from "date-fns";
import {
  useGetConsultations,
  getGetConsultationsQueryKey,
  useCancelConsultation,
  useRevokeConsultationReport,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Video,
  Clock,
  CalendarDays,
  ExternalLink,
  X,
  Stethoscope,
  CheckCircle2,
  AlertCircle,
  Hourglass,
  FileText,
  ShieldOff,
} from "lucide-react";

const STATUS_STYLES: Record<string, { label: string; className: string; icon: typeof Clock }> = {
  pending: {
    label: "Pending confirmation",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    icon: Hourglass,
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-primary/10 text-primary border-primary/30",
    icon: CheckCircle2,
  },
  completed: {
    label: "Completed",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-muted text-muted-foreground border-border",
    icon: AlertCircle,
  },
};

function getInitials(name: string) {
  return name
    .replace(/^Dr\.?\s*/i, "")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function Consultations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useGetConsultations({
    query: { queryKey: getGetConsultationsQueryKey() },
  });
  const cancelMutation = useCancelConsultation();
  const revokeMutation = useRevokeConsultationReport();

  const handleRevoke = (id: number) => {
    revokeMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Report access revoked" });
          queryClient.invalidateQueries({ queryKey: getGetConsultationsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Could not revoke access",
            description: err?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleCancel = (id: number) => {
    cancelMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Consultation cancelled" });
          queryClient.invalidateQueries({ queryKey: getGetConsultationsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Could not cancel",
            description: err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const consultations = data ?? [];

  return (
    <div className="container mx-auto p-4 py-8 max-w-4xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Consultations</h1>
          <p className="text-muted-foreground mt-1">
            Track your virtual doctor visits and meeting links.
          </p>
        </div>
        <Link href="/doctors">
          <Button data-testid="button-book-new">
            <Video className="w-4 h-4 mr-2" />
            Book a new consultation
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : consultations.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border">
          <Stethoscope className="w-16 h-16 mx-auto text-muted mb-4" />
          <h2 className="text-xl font-semibold mb-2">No consultations yet</h2>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Browse our verified Nigerian doctors and request your first virtual consultation.
          </p>
          <Link href="/doctors">
            <Button>Find a doctor</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {consultations.map((c) => {
            const status = STATUS_STYLES[c.status] ?? STATUS_STYLES["pending"]!;
            const StatusIcon = status.icon;
            const scheduled = new Date(c.scheduledAt);
            const isUpcoming = scheduled.getTime() > Date.now() && c.status !== "cancelled";

            return (
              <Card key={c.id} data-testid={`card-consultation-${c.id}`}>
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row gap-4 md:items-start justify-between">
                    <div className="flex gap-4 flex-1">
                      <Avatar className="w-12 h-12 flex-shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                          {c.doctor ? getInitials(c.doctor.name) : "DR"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-foreground">
                            {c.doctor?.name ?? "Doctor"}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${status.className}`}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                        </div>
                        <p className="text-sm text-primary">{c.doctor?.specialty}</p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1">
                            <CalendarDays className="w-3.5 h-3.5" />
                            {format(scheduled, "EEE, MMM d, yyyy")}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {format(scheduled, "h:mm a")} • {c.durationMinutes} min
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-3 italic">
                          "{c.reason}"
                        </p>
                        {c.adminNotes && (
                          <div className="mt-3 p-2 rounded-md bg-muted/50 text-sm">
                            <span className="font-medium">Note from EazyHealth: </span>
                            {c.adminNotes}
                          </div>
                        )}
                        {c.hasSharedReport && (
                          <div className="mt-3 flex items-center justify-between gap-2 p-2 rounded-md border border-primary/20 bg-primary/5 text-sm">
                            <span className="flex items-center gap-1.5 text-primary">
                              <FileText className="w-4 h-4" />
                              Report shared with this doctor
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive h-7"
                              onClick={() => handleRevoke(c.id)}
                              disabled={revokeMutation.isPending}
                              data-testid={`button-revoke-${c.id}`}
                            >
                              <ShieldOff className="w-3.5 h-3.5 mr-1" />
                              Revoke
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 md:items-end">
                      {c.meetingLink && c.status === "confirmed" && (
                        <Button asChild data-testid={`button-join-${c.id}`}>
                          <a href={c.meetingLink} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4 mr-2" />
                            Join meeting
                          </a>
                        </Button>
                      )}
                      {isUpcoming && c.status !== "completed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCancel(c.id)}
                          disabled={cancelMutation.isPending}
                          data-testid={`button-cancel-${c.id}`}
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
