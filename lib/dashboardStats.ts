import type { Report } from "@/types/emergency";

export interface DashboardStats {
  totalReports: number;
  criticalIncidents: number;
  highPriority: number;
  criticalOrHigh: number;
  mediumPriority: number;
  lowPriority: number;
  verifiedIncidents: number;
  activeIncidents: number;
  resolvedIncidents: number;
  awaitingVerification: number;
  activeResources: number;
  resourceUtilization: number;
}

/**
 * Computes operator dashboard statistics strictly from non-simulated records.
 */
export function computeDashboardStats(reports: Report[]): DashboardStats {
  const realReports = reports.filter((r) => !r.isSimulated);

  const totalApprovedResources = realReports.reduce(
    (sum, r) =>
      sum +
      (r.resourceRecommendations?.filter((rec) => rec.approvalStatus === "approved").length || 0),
    0
  );
  const totalRecommendations = realReports.reduce(
    (sum, r) => sum + (r.resourceRecommendations?.length || 0),
    0
  );

  const criticalIncidents = realReports.filter(
    (r) => r.priority === "critical" && r.status !== "rejected"
  ).length;
  const highPriority = realReports.filter(
    (r) => r.priority === "high" && r.status !== "rejected"
  ).length;
  const mediumPriority = realReports.filter(
    (r) => r.priority === "medium" && r.status !== "rejected"
  ).length;
  const lowPriority = realReports.filter(
    (r) => r.priority === "low" && r.status !== "rejected"
  ).length;

  return {
    totalReports: realReports.length,
    criticalIncidents,
    highPriority,
    criticalOrHigh: criticalIncidents + highPriority,
    mediumPriority,
    lowPriority,
    verifiedIncidents: realReports.filter((r) => r.status === "verified").length,
    activeIncidents: realReports.filter(
      (r) => r.status === "verified" && r.incidentStatus !== "resolved" && !r.mergedIntoId
    ).length,
    resolvedIncidents: realReports.filter(
      (r) => r.status === "verified" && r.incidentStatus === "resolved"
    ).length,
    awaitingVerification: realReports.filter((r) => r.status === "awaiting_verification").length,
    activeResources: totalApprovedResources,
    resourceUtilization:
      totalRecommendations > 0
        ? Math.round((totalApprovedResources / totalRecommendations) * 100)
        : 0
  };
}

export const PRIORITY_RANK: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3
};

export function sortReportsByPriorityAndDate(reports: Report[]): Report[] {
  return [...reports].sort(
    (a, b) =>
      (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
