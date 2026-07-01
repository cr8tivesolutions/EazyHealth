import { useState } from "react";
import { format } from "date-fns";
import type { QueryKey } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import type { Notification, NotificationList } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Bell,
  FileText,
  CalendarPlus,
  CalendarCheck,
  Video,
  CheckCircle2,
  XCircle,
  Check,
} from "lucide-react";

function notificationIcon(type: Notification["type"]) {
  switch (type) {
    case "report_shared":
      return <FileText className="w-4 h-4 text-blue-600" />;
    case "consultation_confirmed":
      return <CalendarCheck className="w-4 h-4 text-primary" />;
    case "meeting_link_set":
      return <Video className="w-4 h-4 text-primary" />;
    case "consultation_completed":
      return <CheckCircle2 className="w-4 h-4 text-blue-600" />;
    case "consultation_cancelled":
      return <XCircle className="w-4 h-4 text-muted-foreground" />;
    case "consultation_booked":
    default:
      return <CalendarPlus className="w-4 h-4 text-primary" />;
  }
}

type MarkReadMutation = {
  mutate: (
    variables: { data: { ids?: number[] | null } },
    options?: { onSuccess?: () => void; onError?: (err: unknown) => void },
  ) => void;
  isPending: boolean;
};

export function NotificationsBell({
  data,
  isLoading,
  queryKey,
  markRead,
}: {
  data: NotificationList | undefined;
  isLoading: boolean;
  queryKey: QueryKey;
  markRead: MarkReadMutation;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return;
    markRead.mutate(
      { data: { ids: null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey });
        },
        onError: (err: unknown) => {
          const e = err as { data?: { error?: string }; message?: string };
          toast({
            title: "Couldn't update notifications",
            description: e?.data?.error ?? e?.message ?? "Please try again.",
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
                    <span
                      className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary"
                      aria-label="unread"
                    />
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
