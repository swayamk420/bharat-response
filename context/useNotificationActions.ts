import { useCallback } from "react";
import type { AppNotification } from "@/types/emergency";

type ExecuteServerMutation = (
  url: string,
  method: "PATCH" | "DELETE" | "POST",
  body: Record<string, unknown>,
  fallbackError: string,
  options?: { refreshOnComplete?: boolean }
) => Promise<void>;

interface UseNotificationActionsParams {
  dbStatus: "checking" | "connected" | "unavailable";
  setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  executeServerMutation: ExecuteServerMutation;
}

/**
 * Provides memoized notification CRUD actions backed by local state and Supabase API sync.
 */
export function useNotificationActions({
  dbStatus,
  setNotifications,
  executeServerMutation
}: UseNotificationActionsParams) {
  const addNotification = useCallback(
    (notification: Omit<AppNotification, "id" | "timestamp" | "read">) => {
      const n: AppNotification = {
        ...notification,
        id: `NOT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        read: false
      };
      setNotifications((prev) => (prev.some((item) => item.id === n.id) ? prev : [n, ...prev]));
      if (dbStatus === "connected") {
        void executeServerMutation(
          "/api/notifications",
          "POST",
          {
            externalId: n.id,
            incidentId: n.relatedId ?? null,
            relatedExternalId: n.relatedId ?? null,
            relatedType: n.relatedType ?? null,
            title: n.title,
            message: n.description,
            notificationType: n.kind,
            level: n.level,
            isRead: false,
            isDemo: Boolean(n.isDemo)
          },
          "Failed to save notification.",
          { refreshOnComplete: false }
        );
      }
    },
    [dbStatus, executeServerMutation, setNotifications]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      if (dbStatus === "connected") {
        void executeServerMutation(
          "/api/notifications",
          "PATCH",
          { id },
          "Failed to mark notification as read.",
          { refreshOnComplete: false }
        );
      }
    },
    [dbStatus, executeServerMutation, setNotifications]
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (dbStatus === "connected") {
      void executeServerMutation(
        "/api/notifications",
        "PATCH",
        { markAll: true },
        "Failed to mark all notifications as read.",
        { refreshOnComplete: false }
      );
    }
  }, [dbStatus, executeServerMutation, setNotifications]);

  const deleteNotification = useCallback(
    (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (dbStatus === "connected") {
        void executeServerMutation(
          "/api/notifications",
          "DELETE",
          { id },
          "Failed to delete notification.",
          { refreshOnComplete: false }
        );
      }
    },
    [dbStatus, executeServerMutation, setNotifications]
  );

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
    if (dbStatus === "connected") {
      void executeServerMutation(
        "/api/notifications",
        "DELETE",
        { clearAll: true },
        "Failed to clear notifications.",
        { refreshOnComplete: false }
      );
    }
  }, [dbStatus, executeServerMutation, setNotifications]);

  const clearDemoNotifications = useCallback(() => {
    setNotifications((prev) => prev.filter((n) => !n.isDemo));
    if (dbStatus === "connected") {
      void executeServerMutation(
        "/api/notifications",
        "DELETE",
        { onlyDemo: true },
        "Failed to clear demo notifications.",
        { refreshOnComplete: false }
      );
    }
  }, [dbStatus, executeServerMutation, setNotifications]);

  return {
    addNotification,
    markNotificationRead,
    markAllRead,
    deleteNotification,
    clearAllNotifications,
    clearDemoNotifications
  };
}
