import { Bell, CheckCheck } from "lucide-react";
import {
  useListNotifications,
  useMarkNotificationsRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { formatDate } from "@/lib/format";
import { Link } from "wouter";

interface NotificationBellProps {
  iconClassName?: string;
}

export function NotificationBell({ iconClassName = "w-5 h-5 text-muted-foreground" }: NotificationBellProps) {
  const queryClient = useQueryClient();
  const { data: notifications } = useListNotifications();
  const markRead = useMarkNotificationsRead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      },
    },
  });

  const unreadCount = notifications?.filter((n) => !n.isRead).length || 0;

  const dismiss = (id: number) => markRead.mutate({ data: { ids: [id] } });
  const dismissAll = () => markRead.mutate({ data: { all: true } });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative cursor-pointer hover-elevate p-2 rounded-full"
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
          data-testid="button-notification-bell"
        >
          <Bell className={iconClassName} />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 min-w-4 h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="font-semibold">Notifications</h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={dismissAll}
              disabled={markRead.isPending}
              data-testid="button-mark-all-read"
            >
              <CheckCheck className="w-3 h-3 mr-1" /> Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {!notifications || notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              No notifications yet.
            </div>
          ) : (
            <ul className="divide-y">
              {notifications.slice(0, 20).map((n) => {
                const body = (
                  <div className="flex items-start gap-2 w-full">
                    {!n.isRead && (
                      <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${n.isRead ? "font-normal text-muted-foreground" : "font-semibold"}`}>
                        {n.title}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {formatDate(n.createdAt)}
                      </p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        className="text-[10px] text-primary hover:underline shrink-0"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          dismiss(n.id);
                        }}
                        data-testid={`button-dismiss-notification-${n.id}`}
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                );
                return (
                  <li key={n.id} className="px-4 py-3 hover:bg-muted/30 transition-colors">
                    {n.relatedOrderId ? (
                      <Link href={`/orders/${n.relatedOrderId}`} className="block">
                        {body}
                      </Link>
                    ) : (
                      body
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
