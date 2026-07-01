import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  useGetPharmacyProfile,
  getGetPharmacyProfileQueryKey,
  useUpdatePharmacyProfile,
  useGetPharmacyNotifications,
  getGetPharmacyNotificationsQueryKey,
  useMarkPharmacyNotificationsRead,
  type Pharmacy,
  type Notification,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Store, MapPin, Phone, Clock, AlertCircle, Bell, Check, Pill, FileText, CalendarPlus } from "lucide-react";

export default function PharmacyDashboard() {
  const { data: pharmacy, isLoading, error } = useGetPharmacyProfile({
    query: { queryKey: getGetPharmacyProfileQueryKey() },
  });

  return (
    <div className="container mx-auto p-4 py-8 max-w-3xl">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <span className="bg-primary/10 text-primary p-2 rounded-lg">
              <Store className="w-6 h-6" />
            </span>
            Pharmacy Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Keep your pharmacy details up to date so patients can find you.
          </p>
        </div>
        <NotificationsBell />
      </div>

      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : error || !pharmacy ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <AlertCircle className="w-10 h-10 mx-auto mb-3" />
            <p>No pharmacy is linked to your account yet.</p>
            <p className="text-sm mt-1">Please contact an EazyHealth administrator to link your profile.</p>
          </CardContent>
        </Card>
      ) : (
        <PharmacyProfileForm pharmacy={pharmacy} />
      )}
    </div>
  );
}

function PharmacyProfileForm({ pharmacy }: { pharmacy: Pharmacy }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateMutation = useUpdatePharmacyProfile();

  const [address, setAddress] = useState(pharmacy.address);
  const [phone, setPhone] = useState(pharmacy.phone ?? "");
  const [openHours, setOpenHours] = useState(pharmacy.openHours ?? "");
  const [isOpen24h, setIsOpen24h] = useState(pharmacy.isOpen24h);

  useEffect(() => {
    setAddress(pharmacy.address);
    setPhone(pharmacy.phone ?? "");
    setOpenHours(pharmacy.openHours ?? "");
    setIsOpen24h(pharmacy.isOpen24h);
  }, [pharmacy.id]);

  const handleSave = () => {
    updateMutation.mutate(
      {
        data: {
          address: address.trim(),
          phone: phone.trim() || null,
          openHours: openHours.trim() || null,
          isOpen24h,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Profile updated" });
          queryClient.invalidateQueries({ queryKey: getGetPharmacyProfileQueryKey() });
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
    <Card>
      <CardHeader>
        <CardTitle>{pharmacy.name}</CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <MapPin className="w-4 h-4" /> {pharmacy.city}, {pharmacy.state}
          {!pharmacy.isActive && (
            <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">
              Inactive
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="address" className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4" /> Address
          </Label>
          <Textarea
            id="address"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            data-testid="input-pharmacy-address"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone" className="flex items-center gap-1.5">
            <Phone className="w-4 h-4" /> Phone
          </Label>
          <Input
            id="phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+234..."
            data-testid="input-pharmacy-phone"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="openHours" className="flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> Opening hours
          </Label>
          <Input
            id="openHours"
            value={openHours}
            onChange={(e) => setOpenHours(e.target.value)}
            placeholder="Mon–Sat, 8am–8pm"
            data-testid="input-pharmacy-hours"
          />
        </div>

        <div className="flex items-center justify-between rounded-md border p-3">
          <div>
            <Label htmlFor="open24h" className="font-medium">Open 24 hours</Label>
            <p className="text-sm text-muted-foreground">Show patients you operate around the clock.</p>
          </div>
          <Switch
            id="open24h"
            checked={isOpen24h}
            onCheckedChange={setIsOpen24h}
            data-testid="switch-pharmacy-24h"
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            data-testid="button-save-pharmacy"
          >
            {updateMutation.isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function notificationIcon(type: Notification["type"]) {
  switch (type) {
    case "pharmacy_request":
      return <Pill className="w-4 h-4 text-primary" />;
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

  const { data, isLoading } = useGetPharmacyNotifications({
    query: {
      queryKey: getGetPharmacyNotificationsQueryKey(),
      refetchInterval: 30000,
    },
  });

  const markRead = useMarkPharmacyNotificationsRead();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return;
    markRead.mutate(
      { data: { ids: null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetPharmacyNotificationsQueryKey() });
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
