"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/http";
import { cn, formatDate } from "@/lib/utils";
import type { NotificationDTO } from "@/types";

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unread, setUnread] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    const res = await apiFetch<{ items: NotificationDTO[]; unread: number }>("/api/student/notifications");
    if (res.success) {
      setItems(res.data.items);
      setUnread(res.data.unread);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function sync() {
      const res = await apiFetch<{ items: NotificationDTO[]; unread: number }>("/api/student/notifications");
      if (active && res.success) {
        setItems(res.data.items);
        setUnread(res.data.unread);
      }
    }
    void sync();
    const timer = setInterval(() => {
      void sync();
    }, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function markRead(id?: string) {
    const res = await apiFetch<{ unread: number }>("/api/student/notifications", {
      method: "PATCH",
      json: id ? { id } : { all: true },
    });
    if (!res.success) return;
    setUnread(res.data.unread);
    setItems((prev) => prev.map((n) => (!id || n._id === id ? { ...n, read: true } : n)));
  }

  function handleItemClick(n: NotificationDTO) {
    if (!n.read) void markRead(n._id);
    setOpen(false);
    if (n.link) router.push(n.link);
  }

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        className="relative"
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 grid min-w-4 place-items-center rounded-full bg-saffron-500 px-1 text-[10px] leading-4 font-bold text-navy-950">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border bg-white shadow-lift sm:w-96">
          <div className="flex items-center justify-between border-b bg-surface px-4 py-3">
            <div>
              <p className="font-heading text-sm font-bold text-navy-900">Notifications</p>
              <p className="text-[11px] text-muted-foreground">
                {unread > 0 ? `${unread} unread` : "All caught up"}
              </p>
            </div>
            {unread > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => void markRead()}>
                <CheckCheck className="size-3.5" /> Mark all read
              </Button>
            )}
          </div>

          <div className="max-h-96 divide-y overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleItemClick(n)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-surface/80",
                    !n.read && "bg-royal-50/40",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      n.read ? "bg-slate-300" : "bg-royal-600",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-navy-900">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">{n.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{formatDate(n.createdAt)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
