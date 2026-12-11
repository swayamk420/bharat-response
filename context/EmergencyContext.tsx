"use client";

import React, { createContext, useCallback, useContext, useState, useEffect, useRef, useMemo } from "react";
import { usePathname } from "next/navigation";
import {
  Report,
  Incident,
  AppNotification,
  DuplicateDecision,
  ResourceApprovalStatus,
  LocationVerificationStatus
} from "../types/emergency";
import { computeDashboardStats, type DashboardStats } from "../lib/dashboardStats";
import type { MigrationSummary } from "../lib/supabase/dbService";
import { clearOperatorLocalStorage, INCIDENTS_PAGE_LIMIT } from "./emergencyHelpers";
import { deriveIncidentsFromReports } from "./emergencyMappers";
import { useOperatorSync } from "./useOperatorSync";
import { useNotificationActions } from "./useNotificationActions";
import { useReportMutations } from "./useReportMutations";

interface EmergencyContextType {
  reports: Report[];
  incidents: Incident[];
  dbStatus: "checking" | "connected" | "unavailable";
  dbError: string | null;
  mutationError: string | null;
  clearMutationError: () => void;
  clearOperatorCache: () => void;
  hasLocalStorageToMigrate: boolean;
  isMigrating: boolean;
  migrationResult: MigrationSummary | null;
  runLocalStorageMigration: () => Promise<{ ok: boolean; error?: string; summary?: MigrationSummary }>;
  dismissMigrationBanner: () => void;
  stats: DashboardStats;
  addReport: (report: Omit<Report, "id" | "createdAt" | "auditTrail">) => void;
  submitReportWithAI: (
    message: string,
    options?: {
      reportId?: string;
      incidentType?: string | null;
      locationName?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      affectedPeople?: number | null;
      injuredPeople?: number | null;
      trappedPeople?: number | null;
      requiredResources?: string[];
    }
  ) => Promise<Report>;
  refreshFromServer: (options?: { broadcast?: boolean; force?: boolean }) => Promise<void>;
  submitBulkReportsWithAI: (messages: string[]) => Promise<Report[]>;
  retryReportAI: (reportId: string) => Promise<Report | null>;
  notifications: AppNotification[];
  addNotification: (notification: Omit<AppNotification, "id" | "timestamp" | "read">) => void;
  markNotificationRead: (id: string) => void;
  markAllRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  clearDemoNotifications: () => void;
  confirmReport: (reportId: string, operatorId?: string) => void;
  editReport: (reportId: string, updatedFields: Partial<Report>, operatorId?: string, reason?: string) => void;
  rejectReport: (reportId: string, reason: string, operatorId?: string) => void;
  requestMoreInfo: (reportId: string, reason: string, operatorId?: string) => void;
  updateIncidentStatus: (incidentId: string, status: "active" | "in_progress" | "resolved") => void;
  decideDuplicate: (reportId: string, candidateId: string, decision: DuplicateDecision) => void;
  decideResourceRecommendation: (
    reportId: string,
    recommendationId: string,
    decision:
      | Exclude<ResourceApprovalStatus, "pending">
      | {
          approvalStatus?: Exclude<ResourceApprovalStatus, "pending">;
          editedName?: string;
          editedQuantity?: number | null;
          operatorNote?: string | null;
        }
  ) => void;
  verifyIncidentLocation: (
    reportId: string,
    status: Exclude<LocationVerificationStatus, "unverified" | "suggested">,
    latitude?: number | null,
    longitude?: number | null,
    operatorDecision?: string
  ) => void;
}

const EmergencyContext = createContext<EmergencyContextType | undefined>(undefined);

/**
 * Provides synchronized emergency reports, incidents, notifications, and operator actions.
 */
export function EmergencyProvider({ children }: { children: React.ReactNode }) {
  // Deterministic SSR-safe initial state with zero default/demo data
  const pathname = usePathname();
  const [reports, setReports] = useState<Report[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const hasHydratedLocalRef = useRef(false);

  const incidents = useMemo(() => deriveIncidentsFromReports(reports), [reports]);
  const stats = useMemo(() => computeDashboardStats(reports), [reports]);

  const sync = useOperatorSync({
    pathname,
    incidentsUrl: `/api/incidents?limit=${INCIDENTS_PAGE_LIMIT}`,
    setReports,
    setNotifications,
    hasHydratedLocalRef
  });

  const notificationActions = useNotificationActions({
    dbStatus: sync.dbStatus,
    setNotifications,
    executeServerMutation: sync.executeServerMutation
  });

  const reportMutations = useReportMutations({
    reports,
    dbStatus: sync.dbStatus,
    setReports,
    addNotification: notificationActions.addNotification,
    refreshFromServer: sync.refreshFromServer,
    executeServerMutation: sync.executeServerMutation
  });

  const clearOperatorCache = useCallback(() => {
    hasHydratedLocalRef.current = false;
    clearOperatorLocalStorage();
    setReports([]);
    setNotifications([]);
  }, []);

  // Sync to localStorage only after client hydration has loaded stored values
  useEffect(() => {
    if (typeof window !== "undefined" && hasHydratedLocalRef.current) {
      localStorage.setItem("bharat_response_reports", JSON.stringify(reports));
    }
  }, [reports]);

  useEffect(() => {
    if (typeof window !== "undefined" && hasHydratedLocalRef.current) {
      localStorage.setItem("bharat_response_notifications", JSON.stringify(notifications));
    }
  }, [notifications]);

  const value = useMemo<EmergencyContextType>(
    () => ({
      reports,
      incidents,
      dbStatus: sync.dbStatus,
      dbError: sync.dbError,
      mutationError: sync.mutationError,
      clearMutationError: sync.clearMutationError,
      clearOperatorCache,
      hasLocalStorageToMigrate: sync.hasLocalStorageToMigrate,
      isMigrating: sync.isMigrating,
      migrationResult: sync.migrationResult,
      runLocalStorageMigration: sync.runLocalStorageMigration,
      dismissMigrationBanner: sync.dismissMigrationBanner,
      stats,
      notifications,
      addNotification: notificationActions.addNotification,
      markNotificationRead: notificationActions.markNotificationRead,
      markAllRead: notificationActions.markAllRead,
      deleteNotification: notificationActions.deleteNotification,
      clearAllNotifications: notificationActions.clearAllNotifications,
      clearDemoNotifications: notificationActions.clearDemoNotifications,
      addReport: reportMutations.addReport,
      submitReportWithAI: reportMutations.submitReportWithAI,
      submitBulkReportsWithAI: reportMutations.submitBulkReportsWithAI,
      retryReportAI: reportMutations.retryReportAI,
      refreshFromServer: sync.refreshFromServer,
      confirmReport: reportMutations.confirmReport,
      editReport: reportMutations.editReport,
      rejectReport: reportMutations.rejectReport,
      requestMoreInfo: reportMutations.requestMoreInfo,
      updateIncidentStatus: reportMutations.updateIncidentStatus,
      decideDuplicate: reportMutations.decideDuplicate,
      decideResourceRecommendation: reportMutations.decideResourceRecommendation,
      verifyIncidentLocation: reportMutations.verifyIncidentLocation
    }),
    [
      clearOperatorCache,
      incidents,
      notifications,
      notificationActions,
      reportMutations,
      reports,
      stats,
      sync
    ]
  );

  return <EmergencyContext.Provider value={value}>{children}</EmergencyContext.Provider>;
}

export function useEmergency() {
  const context = useContext(EmergencyContext);
  if (!context) throw new Error("useEmergency must be used within EmergencyProvider");
  return context;
}
