"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useMemo, useCallback } from "react";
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
import type { AnalyzedReportPayload } from "../lib/ai/geminiService";
import { findDuplicateCandidates } from "../lib/ai/pipeline/deduper";
import { runPlannerStage } from "../lib/ai/pipeline/planner";
import { runAuditorStage } from "../lib/ai/pipeline/auditor";

import type { MigrationSummary } from "../lib/supabase/dbService";
import { resolvePlatformFromHost } from "../lib/platform/host";

const OPERATOR_SYNC_CHANNEL = "bharat-response-operator-sync";
const OPERATOR_SYNC_POLL_MS = 15_000;

interface EmergencyContextType {
  reports: Report[];
  incidents: Incident[];
  dbStatus: "checking" | "connected" | "unavailable";
  dbError: string | null;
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
  refreshFromServer: () => Promise<void>;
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
  updateIncidentStatus: (incidentId: string, status: 'active' | 'in_progress' | 'resolved') => void;
  decideDuplicate: (reportId: string, candidateId: string, decision: DuplicateDecision) => void;
  decideResourceRecommendation: (
    reportId: string,
    recommendationId: string,
    decision:
      | Exclude<ResourceApprovalStatus, 'pending'>
      | {
          approvalStatus?: Exclude<ResourceApprovalStatus, 'pending'>;
          editedName?: string;
          editedQuantity?: number | null;
          operatorNote?: string | null;
        }
  ) => void;
  verifyIncidentLocation: (reportId: string, status: Exclude<LocationVerificationStatus, 'unverified' | 'suggested'>, latitude?: number | null, longitude?: number | null, operatorDecision?: string) => void;
  // Simulation Controls
  isSimulating: boolean;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resumeSimulation: () => void;
  resetSimulation: () => void;
}

const EmergencyContext = createContext<EmergencyContextType | undefined>(undefined);

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item || typeof item.id !== "string" || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function loadStoredNotifications(): AppNotification[] {
  if (typeof window === "undefined") return [];
  const saved = localStorage.getItem("bharat_response_notifications");
  if (saved === null) {
    return [];
  }
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? dedupeById(parsed) : [];
  } catch (e) {
    console.error("Failed to parse saved notifications", e);
    return [];
  }
}

export function EmergencyProvider({ children }: { children: React.ReactNode }) {
  // Deterministic SSR-safe initial state with zero default/demo data
  const pathname = usePathname();
  const [reports, setReports] = useState<Report[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const hasHydratedLocalRef = useRef(false);
  const hasLoadedOperatorRef = useRef(false);

  const incidents: Incident[] = useMemo(() => {
    return reports
      .filter((r) => !r.isSimulated && r.status === "verified" && !r.mergedIntoId)
      .map((r) => ({
        id: r.id,
        reportId: r.id,
        incidentType: r.incidentType || "Unclassified",
        priority: r.priority,
        verifiedLocation: r.location || "Location not specified",
        latitude: r.latitude ?? null,
        longitude: r.longitude ?? null,
        locationVerificationStatus: r.locationVerificationStatus || "unverified",
        locationVerifiedAt: r.locationVerifiedAt ?? null,
        status: r.incidentStatus || "active",
        affectedCount: (r.affectedPeople || 0) + (r.trappedPeople || 0),
        reportedAt: r.createdAt,
        updatedAt: r.processingTimestamp || r.createdAt,
        summary: r.originalMessage
      }));
  }, [reports]);

  const [isSimulating, setIsSimulating] = useState(false);
  const [dbStatus, setDbStatus] = useState<"checking" | "connected" | "unavailable">("checking");
  const [dbError, setDbError] = useState<string | null>(null);
  const [hasLocalStorageToMigrate, setHasLocalStorageToMigrate] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<MigrationSummary | null>(null);
  const fetchSeqRef = useRef(0);

  const broadcastOperatorSync = useCallback(() => {
    if (typeof BroadcastChannel === "undefined") return;
    try {
      const bc = new BroadcastChannel(OPERATOR_SYNC_CHANNEL);
      bc.postMessage({ type: "sync", at: Date.now() });
      bc.close();
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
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

  const refreshFromServer = useCallback(async (options?: { broadcast?: boolean }) => {
    if (isIsolatedOperatorRoute()) return;
    const seq = ++fetchSeqRef.current;
    try {
      const [incRes, notifRes] = await Promise.all([
        fetch("/api/incidents"),
        fetch("/api/notifications")
      ]);
      // Drop stale out-of-order responses
      if (seq !== fetchSeqRef.current) return;

      if (incRes.ok) {
        const incData = await incRes.json();
        if (seq !== fetchSeqRef.current) return;
        if (Array.isArray(incData.reports)) {
          setReports(dedupeById(incData.reports));
        }
      }
      if (notifRes.ok) {
        const notifData = await notifRes.json();
        if (seq !== fetchSeqRef.current) return;
        if (Array.isArray(notifData.notifications)) {
          setNotifications(dedupeById(notifData.notifications));
        }
      }
      if (options?.broadcast) {
        broadcastOperatorSync();
      }
    } catch {
      // Keep current state on transient refetch error
    }
  }, [broadcastOperatorSync, isIsolatedOperatorRoute]);

  useEffect(() => {
    let active = true;

    // Citizen Portal (/report or report.* hostname) and auth pages are isolated from operator APIs
    if (isIsolatedOperatorRoute()) {
      hasLoadedOperatorRef.current = false;
      return;
    }
    if (hasLoadedOperatorRef.current) return;
    hasLoadedOperatorRef.current = true;

    // 1. Hydrate browser-only localStorage state AFTER initial hydration (fallback only if DB unavailable)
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

    // 2. Load persisted data from Supabase (authoritative source of truth when connected)
    const loadFromSupabase = async () => {
      try {
        const [incRes, notifRes] = await Promise.all([
          fetch("/api/incidents"),
          fetch("/api/notifications")
        ]);
        if (!active) return;

        if (!incRes.ok) {
          const err = await incRes.json().catch(() => ({}));
          setDbStatus("unavailable");
          setDbError(err.error || "Supabase database unavailable.");
          return;
        }

        const incData = await incRes.json();
        if (!active) return;

        setDbStatus("connected");
        setDbError(null);
        if (Array.isArray(incData.reports)) {
          setReports(dedupeById(incData.reports));
        }

        if (notifRes.ok) {
          const notifData = await notifRes.json();
          if (Array.isArray(notifData.notifications)) {
            setNotifications(dedupeById(notifData.notifications));
          }
        }

        if (typeof window !== "undefined") {
          const savedR = localStorage.getItem("bharat_response_reports");
          const savedN = localStorage.getItem("bharat_response_notifications");
          let hasNonEmptyLocal = false;
          try {
            if (savedR && Array.isArray(JSON.parse(savedR)) && JSON.parse(savedR).length > 0) hasNonEmptyLocal = true;
            if (savedN && Array.isArray(JSON.parse(savedN)) && JSON.parse(savedN).length > 0) hasNonEmptyLocal = true;
          } catch {
            hasNonEmptyLocal = false;
          }
          const alreadyDismissed = localStorage.getItem("bharat_response_migration_dismissed") === "true";
          if (hasNonEmptyLocal && !alreadyDismissed && Array.isArray(incData.reports) && incData.reports.length > 0) {
            setHasLocalStorageToMigrate(true);
          }
        }
      } catch {
        if (!active) return;
        setDbStatus("unavailable");
        setDbError("Unable to reach Supabase API.");
      }
    };

    loadFromSupabase();
    return () => {
      active = false;
    };
  }, [isIsolatedOperatorRoute, pathname]);

  // Cross-tab BroadcastChannel sync + visibility-aware polling + focus refetch
  // (Preserves strict RLS deny-all policies on raw DB tables)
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
        void refreshFromServer();
      };
    }

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshFromServer();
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

  const dismissMigrationBanner = () => {
    setHasLocalStorageToMigrate(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("bharat_response_migration_dismissed", "true");
    }
  };

  const runLocalStorageMigration = async (): Promise<{
    ok: boolean;
    error?: string;
    summary?: MigrationSummary;
  }> => {
    if (typeof window === "undefined") return { ok: false, error: "Browser storage unavailable." };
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

      // Refresh state from Supabase without deleting localStorage
      const [incRes, notifRes] = await Promise.all([
        fetch("/api/incidents"),
        fetch("/api/notifications")
      ]);
      if (incRes.ok) {
        const incData = await incRes.json();
        if (Array.isArray(incData.reports)) setReports(dedupeById(incData.reports));
      }
      if (notifRes.ok) {
        const notifData = await notifRes.json();
        if (Array.isArray(notifData.notifications)) setNotifications(notifData.notifications);
      }

      return { ok: true, summary };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Migration request failed."
      };
    } finally {
      setIsMigrating(false);
    }
  };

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

  // Simulation state is isolated in SimulateNightPanel (/operations); never inject simulated records into real reports/stats.

  const addNotification = (notification: Omit<AppNotification, "id" | "timestamp" | "read">) => {
    const n: AppNotification = {
      ...notification,
      id: `NOT-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
      timestamp: new Date().toISOString(),
      read: false
    };
    setNotifications(prev => (prev.some(item => item.id === n.id) ? prev : [n, ...prev]));
    if (dbStatus === "connected") {
      fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        })
      }).catch(() => {});
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    if (dbStatus === "connected") {
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      }).catch(() => {});
    }
  };
  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    if (dbStatus === "connected") {
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true })
      }).catch(() => {});
    }
  };
  const deleteNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (dbStatus === "connected") {
      fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      }).catch(() => {});
    }
  };
  const clearAllNotifications = () => {
    setNotifications([]);
    if (dbStatus === "connected") {
      fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearAll: true })
      }).catch(() => {});
    }
  };
  const clearDemoNotifications = () => {
    setNotifications(prev => prev.filter(n => !n.isDemo));
    if (dbStatus === "connected") {
      fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onlyDemo: true })
      }).catch(() => {});
    }
  };

  const mapAnalysisToReport = (
    analysis: AnalyzedReportPayload,
    fallbackId?: string
  ): Report => {
    const now = new Date().toISOString();
    return {
      id: fallbackId || analysis.reportId || `REP-${Math.floor(1000 + Math.random() * 9000)}`,
      originalMessage: analysis.originalMessage,
      detectedLanguage: analysis.detectedLanguage,
      languageConfidence: analysis.languageConfidence,
      incidentType: analysis.incidentType,
      location: analysis.location,
      affectedPeople: analysis.affectedPeople,
      injuredPeople: analysis.injuredPeople,
      trappedPeople: analysis.trappedPeople,
      requiredResources: analysis.requiredResources,
      urgency: analysis.urgency,
      priority: analysis.priority,
      priorityExplanation: analysis.priorityExplanation,
      status: "awaiting_verification",
      confidenceScore: analysis.confidenceScore,
      needsHumanVerification: true,
      verificationReasons: analysis.verificationReasons,
      evidence: analysis.evidence,
      processingStatus: analysis.processingStatus,
      processingTimestamp: analysis.processingTimestamp,
      processingError: analysis.processingError,
      locationVerificationStatus: "unverified",
      latitude: null,
      longitude: null,
      isSimulated: false,
      createdAt: now,
      auditTrail: [
        {
          timestamp: now,
          operatorId: "OP-01",
          action: "created"
        },
        {
          timestamp: analysis.processingTimestamp || now,
          operatorId: "GEMINI-AI",
          action: "ai_analyzed",
          reason:
            analysis.processingStatus === "completed"
              ? "Structured extraction completed"
              : analysis.processingError || "AI processing failed"
        }
      ]
    };
  };

  const emitReportAnalysisNotifications = (report: Report) => {
    const isCritical = report.priority === "critical";
    addNotification({
      title: isCritical ? "Critical emergency report received" : "New report received",
      description: report.originalMessage?.slice(0, 120) || "A new report was submitted.",
      level: isCritical ? "critical" : "info",
      kind: isCritical ? "critical_report" : "new_report",
      relatedId: report.id,
      relatedType: "report"
    });

    if (report.processingStatus === "completed") {
      addNotification({
        title: "AI processing completed",
        description: `Report ${report.id} analyzed (${report.detectedLanguage}, ${report.priority} priority).`,
        level: "info",
        kind: "ai_processing_completed",
        relatedId: report.id,
        relatedType: "report"
      });
    } else if (report.processingStatus === "failed" || report.processingStatus === "unavailable") {
      addNotification({
        title: "AI processing failed",
        description: report.processingError || `AI analysis failed for ${report.id}; manual review required.`,
        level: "warning",
        kind: "ai_processing_failed",
        relatedId: report.id,
        relatedType: "report"
      });
    }

    if (report.needsHumanVerification || report.status === "awaiting_verification") {
      addNotification({
        title: "Verification required",
        description: `Report ${report.id} requires human verification.`,
        level: "warning",
        kind: "awaiting_verification",
        relatedId: report.id,
        relatedType: "report"
      });
    }

    if (report.duplicateCandidates && report.duplicateCandidates.length > 0) {
      addNotification({
        title: "Duplicate candidate detected",
        description: `${report.duplicateCandidates.length} potential duplicate(s) found for ${report.id}. Operator review required.`,
        level: "warning",
        kind: "duplicate_detected",
        relatedId: report.id,
        relatedType: "report"
      });
    }

    if (report.pipelineAudit?.flaggedForHumanReview) {
      addNotification({
        title: "AI pipeline audit flagged report",
        description: `Auditor flagged ${report.id} (${report.pipelineAudit.issues.length} issue(s)).`,
        level: "warning",
        kind: "pipeline_audit_flagged",
        relatedId: report.id,
        relatedType: "report"
      });
    }
  };

  const submitReportWithAI = async (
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
  ): Promise<Report> => {
    const reportId = options?.reportId || `REP-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const response = await fetch("/api/pipeline/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          reportId,
          incidentType: options?.incidentType ?? null,
          locationName: options?.locationName ?? null,
          latitude: options?.latitude ?? null,
          longitude: options?.longitude ?? null,
          affectedPeople: options?.affectedPeople ?? null,
          injuredPeople: options?.injuredPeople ?? null,
          trappedPeople: options?.trappedPeople ?? null,
          requiredResources: options?.requiredResources ?? [],
          persist: dbStatus === "connected"
        })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server error (${response.status})`);
      }
      const data = await response.json();
      const extracted = data.pipeline?.extracted ?? data.report;
      const baseReport = data.persistedReport
        ? (data.persistedReport as Report)
        : {
            ...mapAnalysisToReport(extracted, reportId),
            incidentType: extracted.incidentType || options?.incidentType || null,
            location: extracted.location || options?.locationName || null,
            affectedPeople: extracted.affectedPeople ?? options?.affectedPeople ?? null,
            injuredPeople: extracted.injuredPeople ?? options?.injuredPeople ?? null,
            trappedPeople: extracted.trappedPeople ?? options?.trappedPeople ?? null,
            requiredResources: Array.from(
              new Set([...(extracted.requiredResources || []), ...(options?.requiredResources || [])])
            ),
            latitude: options?.latitude ?? null,
            longitude: options?.longitude ?? null,
            locationVerificationStatus: "unverified" as const
          };

      const dupCandidates = baseReport.duplicateCandidates?.length
        ? baseReport.duplicateCandidates
        : data.pipeline?.duplicates || findDuplicateCandidates(baseReport, reports);
      const recs = baseReport.resourceRecommendations?.length
        ? baseReport.resourceRecommendations
        : data.pipeline?.recommendations ||
          runPlannerStage({
            incidentId: baseReport.id,
            incidentType: baseReport.incidentType,
            priority: baseReport.priority,
            verifiedLocation: baseReport.location,
            affectedPeople: baseReport.affectedPeople,
            injuredPeople: baseReport.injuredPeople,
            trappedPeople: baseReport.trappedPeople,
            requiredResources: baseReport.requiredResources
          });
      const audit =
        baseReport.pipelineAudit ||
        data.pipeline?.audit ||
        runAuditorStage({
          extracted,
          duplicates: dupCandidates,
          recommendations: recs,
          stages: [
            { stage: "extractor", promptVersion: "extractor-v1.0", status: extracted.processingStatus === "completed" ? "completed" : "failed" },
            { stage: "prioritizer", promptVersion: "prioritizer-deterministic-v1.0", status: "completed" },
            { stage: "deduper", promptVersion: "deduper-v1.0", status: "completed" },
            { stage: "planner", promptVersion: "planner-v1.0", status: "completed" }
          ]
        });

      const report: Report = {
        ...baseReport,
        duplicateCandidates: dupCandidates,
        resourceRecommendations: recs,
        pipelineAudit: audit
      };
      setReports((prev) => dedupeById([report, ...prev]));
      emitReportAnalysisNotifications(report);
      if (dbStatus === "connected" && data.persistedReport) {
        void refreshFromServer({ broadcast: true });
      }
      return report;
    } catch (error) {
      const now = new Date().toISOString();
      const errorMsg = error instanceof Error ? error.message : "Network error contacting AI service.";
      const fallbackReport: Report = {
        id: reportId,
        originalMessage: message,
        detectedLanguage: "Unknown",
        languageConfidence: 0,
        incidentType: null,
        location: null,
        affectedPeople: null,
        injuredPeople: null,
        trappedPeople: null,
        requiredResources: [],
        urgency: "unknown",
        priority: "low",
        priorityExplanation: "AI processing unavailable; preserved for manual review.",
        status: "awaiting_verification",
        confidenceScore: 0,
        needsHumanVerification: true,
        verificationReasons: [errorMsg],
        evidence: [],
        processingStatus: "unavailable",
        processingTimestamp: now,
        processingError: errorMsg,
        isSimulated: false,
        createdAt: now,
        auditTrail: [{ timestamp: now, operatorId: "OP-01", action: "created" }]
      };
      setReports((prev) => [fallbackReport, ...prev]);
      emitReportAnalysisNotifications(fallbackReport);
      return fallbackReport;
    }
  };

  const submitBulkReportsWithAI = async (messages: string[]): Promise<Report[]> => {
    const cleaned = messages.map((m) => m.trim()).filter(Boolean);
    if (cleaned.length === 0) return [];

    const payload = cleaned.map((msg, idx) => ({
      id: `REP-${Math.floor(1000 + Math.random() * 9000)}-${idx + 1}`,
      message: msg
    }));

    try {
      const response = await fetch("/api/reports/analyze-bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reports: payload, persist: dbStatus === "connected" })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Bulk server error (${response.status})`);
      }
      const data = await response.json();
      const newReports: Report[] = (
        data.results as Array<AnalyzedReportPayload & { persistedId?: string }>
      ).map((res) => ({
        ...mapAnalysisToReport(res),
        ...(res.persistedId ? { id: res.persistedId, externalId: res.reportId } : {})
      }));
      setReports((prev) => [...newReports, ...prev]);
      newReports.forEach((r) => emitReportAnalysisNotifications(r));
      if (dbStatus === "connected") {
        void refreshFromServer({ broadcast: true });
      }
      return newReports;
    } catch (error) {
      const now = new Date().toISOString();
      const errorMsg = error instanceof Error ? error.message : "Bulk AI request failed.";
      const fallbackReports: Report[] = payload.map((item) => ({
        id: item.id,
        originalMessage: item.message,
        detectedLanguage: "Unknown",
        languageConfidence: 0,
        incidentType: null,
        location: null,
        affectedPeople: null,
        injuredPeople: null,
        trappedPeople: null,
        requiredResources: [],
        urgency: "unknown",
        priority: "low",
        priorityExplanation: "Bulk AI processing unavailable; preserved for manual review.",
        status: "awaiting_verification",
        confidenceScore: 0,
        needsHumanVerification: true,
        verificationReasons: [errorMsg],
        evidence: [],
        processingStatus: "unavailable",
        processingTimestamp: now,
        processingError: errorMsg,
        isSimulated: false,
        createdAt: now,
        auditTrail: [{ timestamp: now, operatorId: "OP-01", action: "created" }]
      }));
      setReports((prev) => [...fallbackReports, ...prev]);
      fallbackReports.forEach((r) => emitReportAnalysisNotifications(r));
      return fallbackReports;
    }
  };

  const retryReportAI = async (reportId: string): Promise<Report | null> => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return null;

    try {
      const response = await fetch("/api/reports/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: target.originalMessage, reportId: target.id })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Retry failed (${response.status})`);
      }
      const data = await response.json();
      const analysis: AnalyzedReportPayload = data.report;
      const now = new Date().toISOString();

      const updatedReport: Report = {
        ...target,
        detectedLanguage: analysis.detectedLanguage,
        languageConfidence: analysis.languageConfidence,
        incidentType: analysis.incidentType,
        location: analysis.location,
        affectedPeople: analysis.affectedPeople,
        injuredPeople: analysis.injuredPeople,
        trappedPeople: analysis.trappedPeople,
        requiredResources: analysis.requiredResources,
        urgency: analysis.urgency,
        priority: analysis.priority,
        priorityExplanation: analysis.priorityExplanation,
        confidenceScore: analysis.confidenceScore,
        needsHumanVerification: analysis.needsHumanVerification,
        verificationReasons: analysis.verificationReasons,
        evidence: analysis.evidence,
        processingStatus: analysis.processingStatus,
        processingTimestamp: analysis.processingTimestamp,
        processingError: analysis.processingError,
        auditTrail: [
          ...target.auditTrail,
          {
            timestamp: now,
            operatorId: "GEMINI-AI",
            action: "ai_analyzed",
            reason:
              analysis.processingStatus === "completed"
                ? "AI retry succeeded"
                : analysis.processingError || "AI retry failed"
          }
        ]
      };

      setReports((prev) => prev.map((r) => (r.id === reportId ? updatedReport : r)));
      addNotification({
        title:
          updatedReport.processingStatus === "completed"
            ? "AI processing completed"
            : "AI processing failed",
        description:
          updatedReport.processingStatus === "completed"
            ? `Retry succeeded for ${reportId}.`
            : updatedReport.processingError || `Retry failed for ${reportId}.`,
        level: updatedReport.processingStatus === "completed" ? "info" : "warning",
        kind:
          updatedReport.processingStatus === "completed"
            ? "ai_processing_completed"
            : "ai_processing_failed",
        relatedId: reportId,
        relatedType: "report"
      });
      return updatedReport;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Retry failed.";
      addNotification({
        title: "AI processing failed",
        description: errorMsg,
        level: "warning",
        kind: "ai_processing_failed",
        relatedId: reportId,
        relatedType: "report"
      });
      return null;
    }
  };

  const addReport = (newReport: Omit<Report, "id" | "createdAt" | "auditTrail">) => {
    const report: Report = {
      ...newReport,
      id: `REP-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      auditTrail: [{ timestamp: new Date().toISOString(), operatorId: "OP-01", action: "created" }]
    };
    setReports((prev) => [report, ...prev]);
    const isCritical = report.priority === 'critical';
    addNotification({
      title: isCritical ? "Critical emergency report received" : "New report received",
      description: report.originalMessage?.slice(0, 120) || "A new report was submitted.",
      level: isCritical ? 'critical' : 'info',
      kind: isCritical ? 'critical_report' : 'new_report',
      relatedId: report.id,
      relatedType: 'report'
    });
    if (report.status === 'awaiting_verification') {
      addNotification({
        title: "Verification required",
        description: `Report ${report.id} is awaiting verification.`,
        level: 'warning',
        kind: 'awaiting_verification',
        relatedId: report.id,
        relatedType: 'report'
      });
    }
  };

  const confirmReport = (reportId: string, operatorId?: string) => {
    const timestamp = new Date().toISOString();
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: "verified" as const,
              incidentStatus: r.incidentStatus || "active",
              needsHumanVerification: false,
              auditTrail: [
                ...r.auditTrail,
                { timestamp, operatorId: operatorId || "Operator", action: "confirmed" as const }
              ]
            }
          : r
      )
    );

    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirmed", ...(operatorId ? { operatorId } : {}) })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }

    addNotification({
      title: "Report confirmed",
      description: `Report ${target.id} confirmed as active incident.`,
      level: 'info',
      kind: 'report_confirmed',
      relatedId: target.id,
      relatedType: 'incident'
    });
  };

  const editReport = (reportId: string, updatedFields: Partial<Report>, operatorId = "OP-01", reason = "Operator field correction") => {
    const timestamp = new Date().toISOString();
    setReports((prev) =>
      prev.map((r) => {
        if (r.id === reportId) {
          const previousValues: Record<string, unknown> = {};
          const updatedValues: Record<string, unknown> = {};

          Object.keys(updatedFields).forEach((key) => {
            const k = key as keyof Report;
            if (r[k] !== updatedFields[k]) {
              previousValues[k] = r[k];
              updatedValues[k] = updatedFields[k];
            }
          });

          const updated = {
            ...r,
            ...updatedFields,
            auditTrail: [
              ...r.auditTrail,
              {
                timestamp,
                operatorId,
                action: "edited" as const,
                previousValues,
                updatedValues,
                reason
              }
            ]
          };

          return updated;
        }
        return r;
      })
    );
    addNotification({
      title: "Report updated",
      description: `Report ${reportId} was updated (${reason}).`,
      level: 'info',
      kind: 'report_edited',
      relatedId: reportId,
      relatedType: 'report'
    });
    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edited", operatorId, reason, fields: updatedFields })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
  };

  const rejectReport = (reportId: string, reason: string, operatorId?: string) => {
    const timestamp = new Date().toISOString();
    setReports((prev) =>
      prev.map((r) => {
        if (r.id === reportId) {
          return {
            ...r,
            status: "rejected" as const,
            needsHumanVerification: false,
            locationVerificationStatus: "rejected" as const,
            latitude: null,
            longitude: null,
            auditTrail: [
              ...r.auditTrail,
              {
                timestamp,
                operatorId: operatorId || "Operator",
                action: "rejected" as const,
                reason
              }
            ]
          };
        }
        return r;
      })
    );

    addNotification({
      title: "Report rejected",
      description: `Report ${reportId} rejected. Reason: ${reason}`,
      level: 'warning',
      kind: 'report_rejected',
      relatedId: reportId,
      relatedType: 'report'
    });
    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rejected", operatorId, reason })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
  };

  const requestMoreInfo = (reportId: string, reason: string, operatorId?: string) => {
    const timestamp = new Date().toISOString();
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: "needs_more_info" as const,
              needsHumanVerification: true,
              auditTrail: [
                ...r.auditTrail,
                {
                  timestamp,
                  operatorId: operatorId || "Operator",
                  action: "requested_info" as const,
                  reason
                }
              ]
            }
          : r
      )
    );

    addNotification({
      title: "More information requested",
      description: `Report ${reportId} marked as Needs More Info. Reason: ${reason}`,
      level: 'info',
      kind: 'awaiting_verification',
      relatedId: reportId,
      relatedType: 'report'
    });

    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "requested_info",
          reason,
          ...(operatorId ? { operatorId } : {})
        })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
  };

  const updateIncidentStatus = (incidentId: string, status: 'active' | 'in_progress' | 'resolved') => {
    const target = reports.find(r => r.id === incidentId);
    if (!target) return;

    setReports(prev => prev.map(r => (r.id === incidentId ? { ...r, incidentStatus: status } : r)));

    const resolved = status === 'resolved';
    if (dbStatus === "connected") {
      fetch(`/api/incidents/${incidentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", fields: { incidentStatus: status } })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
    addNotification({
      title: resolved ? "Incident resolved" : "Incident status updated",
      description: `Incident ${incidentId} is now ${status.replace('_', ' ')}.`,
      level: 'info',
      kind: resolved ? 'incident_resolved' : 'incident_status',
      relatedId: incidentId,
      relatedType: 'incident'
    });
  };

  const decideDuplicate = (
    reportId: string,
    candidateId: string,
    decision: DuplicateDecision
  ) => {
    const now = new Date().toISOString();
    setReports((prev) =>
      prev.map((r) => {
        if (r.id !== reportId) return r;
        const targetCand = r.duplicateCandidates?.find((c) => c.id === candidateId);
        return {
          ...r,
          mergedIntoId:
            decision === "confirmed_duplicate" && targetCand
              ? targetCand.candidateIncidentId
              : r.mergedIntoId,
          duplicateCandidates: (r.duplicateCandidates || []).map((c) =>
            c.id === candidateId
              ? { ...c, decision, operatorId: "OP-01", decidedAt: now }
              : c
          ),
          auditTrail: [
            ...r.auditTrail,
            {
              timestamp: now,
              operatorId: "OP-01",
              action: "edited",
              reason: `Duplicate candidate ${candidateId}: ${decision}`
            }
          ]
        };
      })
    );

    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}/duplicates`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, decision })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
  };

  const decideResourceRecommendation = (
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
  ) => {
    const now = new Date().toISOString();
    const payload = typeof decision === "string" ? { approvalStatus: decision } : decision;
    setReports((prev) =>
      prev.map((r) => {
        if (r.id !== reportId) return r;
        return {
          ...r,
          resourceRecommendations: (r.resourceRecommendations || []).map((rec) =>
            rec.id === recommendationId
              ? {
                  ...rec,
                  approvalStatus: payload.approvalStatus ?? rec.approvalStatus,
                  resourceName: payload.editedName ?? rec.resourceName,
                  requiredQuantity:
                    payload.editedQuantity !== undefined
                      ? payload.editedQuantity
                      : rec.requiredQuantity,
                  operatorNote:
                    payload.operatorNote !== undefined
                      ? payload.operatorNote
                      : rec.operatorNote,
                  decidedAt: now
                }
              : rec
          )
        };
      })
    );

    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}/resources`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId, ...payload })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
  };

  const verifyIncidentLocation = (
    reportId: string,
    status: Exclude<LocationVerificationStatus, "unverified" | "suggested">,
    latitude: number | null = null,
    longitude: number | null = null,
    operatorDecision?: string
  ) => {
    const now = new Date().toISOString();
    const target = reports.find((r) => r.id === reportId);
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              latitude: status === "verified" ? latitude : null,
              longitude: status === "verified" ? longitude : null,
              locationVerificationStatus: status,
              locationVerifiedAt: status === "verified" ? now : null
            }
          : r
      )
    );

    addNotification({
      title: status === "verified" ? "Location verified" : "Location rejected",
      description:
        status === "verified"
          ? `Coordinates verified for ${reportId} (${latitude?.toFixed(4)}, ${longitude?.toFixed(4)}).`
          : `Location rejected for ${reportId}.`,
      level: status === "verified" ? "info" : "warning",
      kind: "location_verified",
      relatedId: reportId,
      relatedType: "report"
    });

    if (dbStatus === "connected") {
      fetch(`/api/incidents/${reportId}/location`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extractedLocation: target?.location ?? null,
          status,
          latitude,
          longitude,
          operatorDecision,
          operatorId: "OP-01",
          persist: true
        })
      })
        .then(() => { void refreshFromServer({ broadcast: true }); })
        .catch(() => {});
    }
  };

  const startSimulation = () => {
    setIsSimulating(true);
  };
  const pauseSimulation = () => setIsSimulating(false);
  const resumeSimulation = () => setIsSimulating(true);
  const resetSimulation = () => {
    setIsSimulating(false);
    setReports((prev) => prev.filter((r) => !r.isSimulated));
  };

  // Compute stats strictly from non-simulated records
  const stats = useMemo(() => computeDashboardStats(reports), [reports]);

  return (
    <EmergencyContext.Provider
      value={{
        reports,
        incidents,
        dbStatus,
        dbError,
        hasLocalStorageToMigrate,
        isMigrating,
        migrationResult,
        runLocalStorageMigration,
        dismissMigrationBanner,
        stats,
        notifications,
        addNotification,
        markNotificationRead,
        markAllRead,
        deleteNotification,
        clearAllNotifications,
        clearDemoNotifications,
        addReport,
        submitReportWithAI,
        submitBulkReportsWithAI,
        retryReportAI,
        refreshFromServer,
        confirmReport,
        editReport,
        rejectReport,
        requestMoreInfo,
        updateIncidentStatus,
        decideDuplicate,
        decideResourceRecommendation,
        verifyIncidentLocation,
        isSimulating,
        startSimulation,
        pauseSimulation,
        resumeSimulation,
        resetSimulation
      }}
    >
      {children}
    </EmergencyContext.Provider>
  );
}

export function useEmergency() {
  const context = useContext(EmergencyContext);
  if (!context) throw new Error("useEmergency must be used within EmergencyProvider");
  return context;
}
