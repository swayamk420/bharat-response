"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";

interface NotificationMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  mounted: boolean;
  menuRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Operator header notification bell button and popover dropdown menu.
 */
export function NotificationMenu({
  open,
  onToggle,
  onClose,
  mounted,
  menuRef
}: NotificationMenuProps) {
  const router = useRouter();
  const {
    notifications,
    markNotificationRead,
    markAllRead,
    deleteNotification,
    clearAllNotifications,
    clearDemoNotifications
  } = useEmergency();
  const { t } = useLanguage();

  const unread = notifications.filter((n) => !n.read).length;
  const hasDemoNotifications = notifications.some((n) => n.isDemo);
  const levelColor = (level: string) =>
    level === "critical" ? "bg-error" : level === "warning" ? "bg-warning" : "bg-info";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="p-2 text-body hover:bg-canvas-soft-2 rounded-full transition-colors relative"
        aria-label={t.shellNotifications}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell size={20} />
        {mounted && unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-error text-white text-[10px] flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-lg border border-hairline bg-canvas shadow-lg z-50">
          <div className="flex items-center justify-between p-3 border-b border-hairline">
            <span className="font-semibold text-ink">{t.shellNotifications}</span>
            <div className="flex gap-2 text-xs">
              {hasDemoNotifications && (
                <button
                  type="button"
                  onClick={clearDemoNotifications}
                  className="text-body hover:text-ink"
                >
                  {t.shellClearDemo}
                </button>
              )}
              <button type="button" onClick={markAllRead} className="text-body hover:text-ink">
                {t.shellMarkAllRead}
              </button>
              <button
                type="button"
                onClick={clearAllNotifications}
                className="text-body hover:text-ink"
              >
                {t.shellClearAll}
              </button>
            </div>
          </div>
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-mute text-sm">{t.shellNoNotifications}</div>
          ) : (
            <ul>
              {notifications
                .slice()
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .map((n) => (
                  <li
                    key={n.id}
                    className={`p-3 border-b border-hairline cursor-pointer hover:bg-canvas-soft-2 ${
                      n.read ? "opacity-60" : ""
                    }`}
                    onClick={() => {
                      markNotificationRead(n.id);
                      if (n.relatedType === "incident") router.push("/incidents");
                      else router.push("/reports");
                      onClose();
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <span className={`mt-1 h-2 w-2 rounded-full ${levelColor(n.level)}`} />
                      <div className="flex-1">
                        <div
                          className={`text-sm ${
                            n.read ? "" : "font-bold"
                          } text-ink flex items-center gap-1.5 flex-wrap`}
                        >
                          <span>{n.title}</span>
                          {n.isDemo && (
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-canvas-soft-2 text-mute border border-hairline">
                              {t.shellDemoBadge}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-body">{n.description}</div>
                        <div className="text-xs text-mute mt-1">
                          {new Date(n.timestamp).toLocaleString()}
                          {n.relatedId ? ` · ${n.relatedId}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteNotification(n.id);
                        }}
                        aria-label="Delete notification"
                        className="text-xs text-mute hover:text-error"
                      >
                        ✕
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
