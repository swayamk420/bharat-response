import { useCallback, useEffect, useRef, useState } from "react";
import type { MigrationSummary } from "@/lib/supabase/dbService";
import { resolvePlatformFromHost } from "@/lib/platform/host";
import type { AppNotification, Report } from "@/types/emergency";
import {
  dedupeById,
  fetchOperatorSnapshot,
  loadStoredNotifications,
  OPERATOR_SYNC_CHANNEL,
  OPERATOR_SYNC_POLL_MS,
  parseApiErrorMessage,
  shouldSkipRefresh
} from "./emergencyHelpers";

interface UseOperatorSyncParams {
  pathname: string | null;
  incidentsUrl: string;
  setReports: React.Dispatch<React.SetStateAction<Report[]>>;
  setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  hasHydratedLocalRef: React.MutableRefObject<boolean>;
}

/**
 * Manages operator DB hydration, localStorage migration, cross-tab BroadcastChannel sync,
 * visibility-aware polling, and server mutation execution.
 */
export function useOperatorSync({
  pathname,
  incidentsUrl,
  setReports,
  setNotifications,
  hasHydratedLocalRef
}: UseOperatorSyncParams) {
  const hasLoadedOperatorRef = useRef(false);
  const fetchSeqRef = useRef(0);
  const lastSyncAtRef = useRef(0);

  const [dbStatus, setDbStatus] = useState<"checking" | "connected" | "unavailable">("checking");
  const [dbError, setDbError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [hasLocalStorageToMigrate, setHasLocalStorageToMigrate] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<MigrationSummary | null>(null);

  const clearMutationError = useCallback(() => setMutationError(null), []);

  const broadcastOperatorSync = useCallback(() => {
    if (typeof BroadcastChannel === "undefined") return;
    try {
      const bc = new BroadcastChannel(OPERATOR_SYNC_CHANNEL);
      bc.postMessage({ type: "sync", at: Date.now() });
      bc.close();
    } catch {
      // Ignore BroadcastChannel errors in restricted browser contexts
    }
  }, []);

  const isIsolatedOperatorRoute = useCallback(() => {
    if (typeof window === "undefined") return false;
    const host = window.location.hostname.toLowerCase();
    const path = pathname || window.location.pathname;
    return (
      resolvePlatformFromHost(host) === "citizen" ||
      path === "/report" ||
      path === "/login" ||
      path.startsWith("/auth")
    );
  }, [pathname]);

  const refreshFromServer = useCallback(
    async (options?: { broadcast?: boolean; force?: boolean }) => {
      if (isIsolatedOperatorRoute()) return;
      if (shouldSkipRefresh(lastSyncAtRef.current, Date.now(), Boolean(options?.force))) {
        return;
      }
      const seq = ++fetchSeqRef.current;
      try {
        const snapshot = await fetchOperatorSnapshot(incidentsUrl);
        if (seq !== fetchSeqRef.current || isIsolatedOperatorRoute()) return;

        if (snapshot.reports) {
          setReports(snapshot.reports);
        }
        if (snapshot.notifications) {
          setNotifications(snapshot.notifications);
        }
        lastSyncAtRef.current = Date.now();
        if (options?.broadcast) {
          broadcastOperatorSync();
        }
      } catch {
        // Keep current state on transient refetch error
      }
    },
    [broadcastOperatorSync, incidentsUrl, isIsolatedOperatorRoute, setNotifications, setReports]
  );

  const executeServerMutation = useCallback(
    async (
      url: string,
      method: "PATCH" | "DELETE" | "POST",
      body: Record<string, unknown>,
      fallbackError: string,
      options?: { refreshOnComplete?: boolean }
    ) => {
      try {
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          setMutationError(parseApiErrorMessage(res.status, errBody, fallbackError));
        } else {
          setMutationError(null);
        }
      } catch {
        setMutationError(fallbackError);
      } finally {
        if (options?.refreshOnComplete !== false) {
          void refreshFromServer({ broadcast: true, force: true });
        }
      }
    },
    [refreshFromServer]
  );

  useEffect(() => {
    let active = true;

    if (isIsolatedOperatorRoute()) {
      hasLoadedOperatorRef.current = false;
      hasHydratedLocalRef.current = false;
      return;
    }
    if (hasLoadedOperatorRef.current) return;
    hasLoadedOperatorRef.current = true;

    if (typeof window !== "undefined") {
      queueMicrotask(() => {
        if (!active) return;
        try {
          const savedReports = localStorage.getItem("bharat_response_reports");
          if (savedReports) {
            const parsed = JSON.parse(savedReports);
            if (Array.isArray(parsed)) {
              setReports(dedupeById(parsed));
            }
          }
        } catch (e) {
          console.error("Failed to parse saved reports", e);
        }

        setNotifications(loadStoredNotifications());
        hasHydratedLocalRef.current = true;
      });
    }

    const loadFromSupabase = async () => {
      try {
        const snapshot = await fetchOperatorSnapshot(incidentsUrl);
        lastSyncAtRef.current = Date.now();
        if (!active) return;

        if (!snapshot.incidentsOk) {
          setDbStatus("unavailable");
          setDbError(snapshot.incidentsError || "Supabase database unavailable.");
          return;
        }

        setDbStatus("connected");
        setDbError(null);
        if (snapshot.reports) {
          setReports(snapshot.reports);
        }
        if (snapshot.notifications) {
          setNotifications(snapshot.notifications);
        }

        if (typeof window !== "undefined") {
          const savedR = localStorage.getItem("bharat_response_reports");
          const savedN = localStorage.getItem("bharat_response_notifications");
          let hasNonEmptyLocal = false;
          try {
            if (savedR && Array.isArray(JSON.parse(savedR)) && JSON.parse(savedR).length > 0)
              hasNonEmptyLocal = true;
            if (savedN && Array.isArray(JSON.parse(savedN)) && JSON.parse(savedN).length > 0)
              hasNonEmptyLocal = true;
          } catch {
            hasNonEmptyLocal = false;
          }
          const alreadyDismissed =
            localStorage.getItem("bharat_response_migration_dismissed") === "true";
          if (
            hasNonEmptyLocal &&
            !alreadyDismissed &&
            snapshot.reports &&
            snapshot.reports.length > 0
          ) {
            setHasLocalStorageToMigrate(true);
          }
        }
      } catch {
        if (!active) return;
        setDbStatus("unavailable");
        setDbError("Unable to reach Supabase API.");
      }
    };

    void loadFromSupabase();
    return () => {
      active = false;
    };
  }, [hasHydratedLocalRef, incidentsUrl, isIsolatedOperatorRoute, pathname, setNotifications, setReports]);

  useEffect(() => {
    if (dbStatus !== "connected" || isIsolatedOperatorRoute()) return;

    const handleFocus = () => {
      void refreshFromServer();
    };
    window.addEventListener("focus", handleFocus);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshFromServer();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const bc =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(OPERATOR_SYNC_CHANNEL)
        : null;
    if (bc) {
      bc.onmessage = () => {
        void refreshFromServer({ force: true });
      };
    }

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshFromServer({ force: true });
      }
    }, OPERATOR_SYNC_POLL_MS);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(pollTimer);
      if (bc) {
        bc.close();
      }
    };
  }, [dbStatus, isIsolatedOperatorRoute, refreshFromServer]);

  const dismissMigrationBanner = useCallback(() => {
    setHasLocalStorageToMigrate(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("bharat_response_migration_dismissed", "true");
    }
  }, []);

  const runLocalStorageMigration = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    summary?: MigrationSummary;
  }> => {
    if (typeof window === "undefined") {
      return { ok: false, error: "Browser storage unavailable." };
    }
    setIsMigrating(true);
    try {
      let localReports: unknown[] = [];
      let localNotifs: unknown[] = [];
      try {
        const r = localStorage.getItem("bharat_response_reports");
        if (r) {
          const parsed = JSON.parse(r);
          if (Array.isArray(parsed)) localReports = parsed;
        }
      } catch {
        localReports = [];
      }
      try {
        const n = localStorage.getItem("bharat_response_notifications");
        if (n) {
          const parsed = JSON.parse(n);
          if (Array.isArray(parsed)) localNotifs = parsed;
        }
      } catch {
        localNotifs = [];
      }

      const res = await fetch("/api/migrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reports: localReports, notifications: localNotifs })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || "Migration failed." };
      }

      const summary = data.summary as MigrationSummary;
      setMigrationResult(summary);

      const snapshot = await fetchOperatorSnapshot("/api/incidents");
      if (snapshot.reports) setReports(snapshot.reports);
      if (snapshot.notifications) setNotifications(snapshot.notifications);

      return { ok: true, summary };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Migration request failed."
      };
    } finally {
      setIsMigrating(false);
    }
  }, [setNotifications, setReports]);

  return {
    dbStatus,
    dbError,
    mutationError,
    clearMutationError,
    hasLocalStorageToMigrate,
    isMigrating,
    migrationResult,
    runLocalStorageMigration,
    dismissMigrationBanner,
    refreshFromServer,
    executeServerMutation
  };
}
