import { useState, useMemo } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useGetDoctors,
  getGetDoctorsQueryKey,
  useCreateConsultation,
  getGetConsultationsQueryKey,
  useGetReports,
  getGetReportsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Stethoscope,
  Languages,
  CalendarDays,
  Wallet,
  Award,
  Video,
  CheckCircle2,
  Search,
} from "lucide-react";

const bookingSchema = z.object({
  date: z.string().min(1, "Please choose a date"),
  time: z.string().min(1, "Please choose a time"),
  durationMinutes: z.string().min(1),
  reason: z.string().min(10, "Please describe your reason in at least 10 characters"),
});

type BookingFormValues = z.infer<typeof bookingSchema>;

type DoctorListItem = {
  id: number;
  name: string;
  specialty: string;
  bio: string;
  photoUrl?: string | null;
  yearsExperience: number;
  consultationFee: number;
  languages: string[];
  availableDays: string[];
};

function formatNaira(amount: number) {
  return `₦${amount.toLocaleString("en-NG")}`;
}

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

export default function Doctors() {
  const [specialtyFilter, setSpecialtyFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [bookingDoctor, setBookingDoctor] = useState<DoctorListItem | null>(null);

  const { data: doctors, isLoading } = useGetDoctors(undefined, {
    query: { queryKey: getGetDoctorsQueryKey() },
  });

  const specialties = useMemo(() => {
    const set = new Set<string>();
    (doctors as DoctorListItem[] | undefined)?.forEach((d) => set.add(d.specialty));
    return Array.from(set).sort();
  }, [doctors]);

  const filtered = useMemo(() => {
    const list = (doctors as DoctorListItem[] | undefined) ?? [];
    return list.filter((d) => {
      if (specialtyFilter !== "all" && d.specialty !== specialtyFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !d.name.toLowerCase().includes(q) &&
          !d.specialty.toLowerCase().includes(q) &&
          !d.bio.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [doctors, specialtyFilter, search]);

  return (
    <div className="container mx-auto p-4 py-8 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
          <span className="bg-primary/10 text-primary p-2 rounded-lg">
            <Video className="w-6 h-6" />
          </span>
          Talk to a Doctor
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Request a virtual consultation with verified Nigerian doctors. Pick a specialty,
          choose a time that works for you, and we will confirm your meeting link.
        </p>
        <div className="mt-3">
          <Link href="/consultations">
            <Button variant="link" className="px-0 text-primary" data-testid="link-my-consultations">
              View my consultations →
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search doctors by name or condition..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="input-search-doctors"
            />
          </div>
          <Select value={specialtyFilter} onValueChange={setSpecialtyFilter}>
            <SelectTrigger className="md:w-64" data-testid="select-specialty">
              <SelectValue placeholder="All specialties" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All specialties</SelectItem>
              {specialties.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Doctors grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-56 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border">
          <Stethoscope className="w-12 h-12 mx-auto text-muted mb-3" />
          <p className="text-muted-foreground">No doctors match your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((doctor) => (
            <Card
              key={doctor.id}
              className="hover:shadow-md transition-shadow"
              data-testid={`card-doctor-${doctor.id}`}
            >
              <CardContent className="p-5">
                <div className="flex gap-4">
                  <Avatar className="w-16 h-16 flex-shrink-0">
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                      {getInitials(doctor.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-lg text-foreground">{doctor.name}</h3>
                    <p className="text-sm text-primary font-medium">{doctor.specialty}</p>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {doctor.bio}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-primary" />
                    <span>{doctor.yearsExperience} yrs experience</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-primary" />
                    <span className="font-semibold text-foreground">
                      {formatNaira(doctor.consultationFee)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-primary" />
                    <span className="truncate">{doctor.languages.join(", ")}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-primary" />
                    <span className="truncate">
                      {doctor.availableDays.length === 7
                        ? "Every day"
                        : doctor.availableDays.map((d) => d.slice(0, 3)).join(", ")}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t flex items-center justify-end">
                  <Button
                    onClick={() => setBookingDoctor(doctor)}
                    data-testid={`button-book-${doctor.id}`}
                  >
                    <Video className="w-4 h-4 mr-2" />
                    Request Consultation
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <BookingDialog
        doctor={bookingDoctor}
        onClose={() => setBookingDoctor(null)}
      />
    </div>
  );
}

function BookingDialog({
  doctor,
  onClose,
}: {
  doctor: DoctorListItem | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createMutation = useCreateConsultation();
  const [success, setSuccess] = useState(false);
  const [reportId, setReportId] = useState<string>("none");
  const [shareConsent, setShareConsent] = useState(false);

  const { data: reports } = useGetReports({
    query: { queryKey: getGetReportsQueryKey(), enabled: !!doctor },
  });

  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0]!;
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      date: tomorrow,
      time: "10:00",
      durationMinutes: "30",
      reason: "",
    },
  });

  const handleClose = () => {
    setSuccess(false);
    setReportId("none");
    setShareConsent(false);
    reset();
    onClose();
  };

  const onSubmit = (values: BookingFormValues) => {
    if (!doctor) return;
    const scheduledAt = new Date(`${values.date}T${values.time}:00`);

    const availableDays = doctor.availableDays ?? [];
    if (availableDays.length > 0) {
      const weekday = scheduledAt.toLocaleDateString("en-US", {
        weekday: "long",
        timeZone: "Africa/Lagos",
      });
      if (!availableDays.includes(weekday)) {
        toast({
          title: "Doctor not available that day",
          description: `${doctor.name} is available on ${availableDays.join(", ")}. Please pick one of those days.`,
          variant: "destructive",
        });
        return;
      }
    }

    const sharingReport = reportId !== "none" && shareConsent;

    createMutation.mutate(
      {
        data: {
          doctorId: doctor.id,
          scheduledAt: scheduledAt.toISOString(),
          durationMinutes: parseInt(values.durationMinutes, 10),
          reason: values.reason,
          ...(sharingReport
            ? { reportId: parseInt(reportId, 10), shareReportConsent: true }
            : {}),
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Consultation requested", description: "We will confirm shortly." });
          setSuccess(true);
          queryClient.invalidateQueries({ queryKey: getGetConsultationsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Could not request consultation",
            description: err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={!!doctor} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[500px]">
        {doctor && !success && (
          <>
            <DialogHeader>
              <DialogTitle>Request consultation with {doctor.name}</DialogTitle>
              <DialogDescription>
                {doctor.specialty} • {formatNaira(doctor.consultationFee)} per session
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="date">Preferred date</Label>
                  <Input
                    id="date"
                    type="date"
                    min={tomorrow}
                    {...register("date")}
                    data-testid="input-booking-date"
                  />
                  {errors.date && (
                    <p className="text-xs text-destructive">{errors.date.message}</p>
                  )}
                  {(doctor.availableDays?.length ?? 0) > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Available: {doctor.availableDays!.join(", ")}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time">Preferred time</Label>
                  <Input
                    id="time"
                    type="time"
                    {...register("time")}
                    data-testid="input-booking-time"
                  />
                  {errors.time && (
                    <p className="text-xs text-destructive">{errors.time.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="duration">Session length</Label>
                <Select
                  value={watch("durationMinutes")}
                  onValueChange={(v) => setValue("durationMinutes", v)}
                >
                  <SelectTrigger id="duration" data-testid="select-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="45">45 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Reason for consultation</Label>
                <Textarea
                  id="reason"
                  placeholder="Briefly describe your symptoms or what you want to discuss..."
                  rows={4}
                  {...register("reason")}
                  data-testid="textarea-reason"
                />
                {errors.reason && (
                  <p className="text-xs text-destructive">{errors.reason.message}</p>
                )}
              </div>

              <div className="space-y-2 border-t pt-4">
                <Label htmlFor="report">Share a report with this doctor (optional)</Label>
                <Select value={reportId} onValueChange={setReportId}>
                  <SelectTrigger id="report" data-testid="select-share-report">
                    <SelectValue placeholder="Don't share a report" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Don't share a report</SelectItem>
                    {(reports ?? []).map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        {r.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {reportId !== "none" && (
                  <div className="flex items-start gap-2 rounded-md bg-muted/50 p-3">
                    <Checkbox
                      id="shareConsent"
                      checked={shareConsent}
                      onCheckedChange={(v) => setShareConsent(v === true)}
                      className="mt-0.5"
                      data-testid="checkbox-share-consent"
                    />
                    <Label htmlFor="shareConsent" className="text-xs font-normal leading-snug">
                      I consent to share this report with {doctor.name} for this consultation only.
                      I can revoke access at any time from my consultations.
                    </Label>
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground bg-muted/50 rounded-md p-3">
                Available on {doctor.availableDays.join(", ") || "any day"}. Check My Consultations
                for provider confirmation and a meeting link. Email delivery is not available.
              </p>

              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={handleClose}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  data-testid="button-submit-booking"
                >
                  {createMutation.isPending ? "Sending..." : "Request consultation"}
                </Button>
              </div>
            </form>
          </>
        )}

        {success && doctor && (
          <div className="py-4 text-center">
            <DialogHeader className="sr-only">
              <DialogTitle>Consultation requested</DialogTitle>
              <DialogDescription>Check My Consultations for the provider response.</DialogDescription>
            </DialogHeader>
            <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold">Request sent!</h3>
            <p className="text-muted-foreground mt-1 max-w-sm mx-auto">
              Your consultation request with {doctor.name} is pending confirmation. You can
              track its status in your consultations.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center mt-5">
              <Button variant="outline" onClick={handleClose}>
                Browse more doctors
              </Button>
              <Link href="/consultations" className="w-full sm:w-auto">
                <Button className="w-full" onClick={handleClose}>View my consultations</Button>
              </Link>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
