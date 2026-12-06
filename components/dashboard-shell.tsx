"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Radio
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translatePriority } from "@/lib/i18n/translations";
import { Report } from "@/types/emergency";
import { AppShell } from "./app-shell";
import DisasterMap from "./map/DisasterMap";
import { filterVerifiedMapPoints, VerifiedMapPoint } from "./map/mapHelpers";
import { NewReportModal } from "./modals/NewReportModal";
import { ConfirmReportModal } from "./modals/ConfirmReportModal";
import { RejectReportModal } from "./modals/RejectReportModal";

const PRIORITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export function DashboardShell() {
  const router = useRouter();
  const { reports, stats, dbStatus, dbError } = useEmergency();
  const { t } = useLanguage();

  const [isNewReportOpen, setIsNewReportOpen] = useState(false);
  const [confirmReport, setConfirmReport] = useState<Report | null>(null);
  const [rejectReport, setRejectReport] = useState<Report | null>(null);

  const pendingReports = useMemo(
    () =>
      reports
        .filter((r) => !r.isSimulated && (r.status === "awaiting_verification" || r.status === "needs_more_info"))
        .sort(
          (a, b) =>
            (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [reports]
  );
  const verifiedIncidents = useMemo(() => reports.filter(r => !r.isSimulated && r.status === 'verified'), [reports]);
  const verifiedMapPoints: VerifiedMapPoint[] = useMemo(() => {
    return filterVerifiedMapPoints(
      reports.filter((r) => !r.isSimulated && r.status !== "rejected" && !r.mergedIntoId)
    ).map((r) => ({
      id: r.id,
      title: r.incidentType || t.commonUnclassified,
      locationName: r.location || t.locationVerified,
      priority: r.priority,
      status: r.status,
      affectedCount: (r.affectedPeople || 0) + (r.trappedPeople || 0),
      latitude: r.latitude as number,
      longitude: r.longitude as number
    }));
  }, [reports, t.commonUnclassified, t.locationVerified]);

  return (
    <AppShell>
            {/* Dashboard Header */}
            <header className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-mute uppercase tracking-widest mb-1 font-mono">
                  {t.dashEyebrow}
                </p>
                <h1 className="text-3xl font-semibold tracking-tight text-ink">
                  {t.dashTitle}
                </h1>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => router.push("/operations")}
                  className="bg-canvas border border-hairline text-ink text-sm font-medium px-3.5 py-2 rounded-sm hover:bg-canvas-soft-2 transition-colors flex items-center gap-2"
                >
                  <Radio size={15} className="text-warning" /> {t.dashSimulateNight}
                </button>
                <button
                  onClick={() => setIsNewReportOpen(true)}
                  className="bg-foreground text-background text-sm font-medium px-4 py-2 rounded-sm hover:opacity-90 transition-colors flex items-center gap-2"
                >
                  <Plus size={16} /> {t.dashNewReport}
                </button>
              </div>
            </header>

            {/* Statistics Row */}
            {dbStatus === "unavailable" && dbError ? (
              <div className="mb-8 rounded-md border border-error/30 bg-error/10 p-4 text-sm text-error">
                <strong>{t.dashDbErrorLabel}:</strong> {dbError} {t.dashDbErrorDesc}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard label={t.dashTotalReports} value={stats.totalReports.toString()} subValue={`${stats.awaitingVerification} ${t.dashAwaitingSub}`} />
                <StatCard
                  label={t.dashPriorityBreakdown}
                  value={stats.criticalOrHigh.toString()}
                  subValue={`${stats.criticalIncidents} ${t.priorityCritical} · ${stats.highPriority} ${t.priorityHigh} · ${stats.mediumPriority} ${t.priorityMedium} · ${stats.lowPriority} ${t.priorityLow}`}
                  variant="critical"
                />
                <StatCard label={t.dashActiveIncidents} value={stats.activeIncidents.toString()} subValue={`${stats.resolvedIncidents} ${t.dashResolvedSub}`} />
                <StatCard label={t.dashResourceUtil} value={`${stats.resourceUtilization}%`} subValue={`${stats.activeResources} ${t.dashApprovedResourcesSub}`} />
              </div>
            )}

            {/* Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Live Incident Feed */}
              <div className="lg:col-span-2 space-y-6">
                <section className="bg-canvas rounded-md border border-hairline shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
                    <h2 className="font-semibold text-ink">{t.dashActiveFeedTitle}</h2>
                    <span className="text-xs font-mono text-mute px-2 py-0.5 rounded-full bg-canvas-soft-2 border border-hairline">
                      {t.dashLiveBadge}
                    </span>
                  </div>
                  <div className="p-0">
                    {verifiedIncidents.length === 0 ? (
                      <div className="p-8 text-center text-body text-sm">{t.dashNoActiveIncidents}</div>
                    ) : (
                      verifiedIncidents.map(r => (
                        <IncidentItem
                          key={r.id}
                          priority={r.priority}
                          type={r.incidentType || t.commonUnknown}
                          location={r.location || t.commonUnknown}
                          language={r.detectedLanguage}
                          time={new Date(r.createdAt).toLocaleTimeString()}
                          summary={r.originalMessage}
                          viewLabel={t.commonView}
                        />
                      ))
                    )}
                    <div className="p-4 text-center border-t border-hairline">
                      <button onClick={() => router.push('/incidents')} className="text-sm font-medium text-link hover:underline">
                        {t.dashViewAllIncidents}
                      </button>
                    </div>
                  </div>
                </section>

                <section className="bg-canvas rounded-md border border-hairline shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-hairline flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-ink">{t.dashInteractiveMapTitle}</h2>
                      <p className="text-xs text-mute">
                        {t.dashShowingVerifiedLocations}: {verifiedMapPoints.length}
                      </p>
                    </div>
                    <button
                      onClick={() => router.push('/map')}
                      className="text-xs font-medium text-link hover:underline"
                    >
                      {t.dashOpenMapVerify}
                    </button>
                  </div>
                  <div className="p-4">
                    <DisasterMap points={verifiedMapPoints} heightClassName="h-72" />
                  </div>
                </section>
              </div>

              {/* Sidebar: Priority Queue & Actions */}
              <div className="space-y-6">
                <section className="bg-canvas rounded-md border border-hairline shadow-sm">
                  <div className="px-5 py-4 border-b border-hairline">
                    <h2 className="font-semibold text-ink text-sm">{t.dashQueueTitle}</h2>
                  </div>
                  <div className="divide-y divide-hairline">
                    {pendingReports.length === 0 ? (
                      <div className="p-4 text-center text-body text-sm">{t.dashNoPendingReports}</div>
                    ) : (
                      pendingReports.map(report => (
                        <PendingReport
                          key={report.id}
                          report={report}
                          onConfirm={() => setConfirmReport(report)}
                          onReject={() => setRejectReport(report)}
                          onOpenReports={() => router.push('/reports')}
                        />
                      ))
                    )}
                  </div>
                  <div className="p-4 border-t border-hairline">
                    <button onClick={() => router.push('/reports')} className="w-full bg-canvas-soft-2 text-ink text-sm font-medium py-2 rounded-sm border border-hairline hover:bg-canvas-soft hover:shadow-sm transition-all">
                      {t.dashGoToQueue}
                    </button>
                  </div>
                </section>

                <section className="bg-canvas-soft-2 rounded-md p-5 border border-hairline">
                  <h2 className="font-semibold text-ink text-sm mb-3">{t.dashSystemHealth}</h2>
                  <div className="space-y-3">
                    <HealthItem label={t.dashGeminiEngine} status={t.dashStatusOnline} />
                    <HealthItem label={t.dashDatabaseSupabase} status={t.dashStatusOnline} />
                    <HealthItem label={t.dashAuditLogger} status={t.dashStatusActive} />
                  </div>
                </section>
              </div>
            </div>
      {/* Modals */}
      <NewReportModal isOpen={isNewReportOpen} onClose={() => setIsNewReportOpen(false)} />
      <ConfirmReportModal report={confirmReport} isOpen={!!confirmReport} onClose={() => setConfirmReport(null)} />
      <RejectReportModal report={rejectReport} isOpen={!!rejectReport} onClose={() => setRejectReport(null)} />
    </AppShell>
  );
}

function StatCard({ label, value, subValue, variant = "default" }: { label: string, value: string, subValue: string, variant?: "default" | "critical" }) {
  return (
    <div className="bg-canvas p-5 rounded-md border border-hairline shadow-sm">
      <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{label}</p>
      <div className="flex items-baseline gap-2">
        <h4 className={cn("text-2xl font-bold tracking-tight", variant === "critical" ? "text-error" : "text-ink")}>
          {value}
        </h4>
      </div>
      <p className="text-xs text-mute mt-1">{subValue}</p>
    </div>
  );
}

function IncidentItem({ priority, type, location, language, time, summary, viewLabel }: { priority: string, type: string, location: string, language: string, time: string, summary: string, viewLabel: string }) {
  const priorityColor = priority === "critical" ? "bg-error" : priority === "high" ? "bg-warning" : "bg-success";
  return (
    <div className="p-5 flex gap-4 hover:bg-canvas-soft transition-colors group cursor-pointer border-t border-hairline first:border-t-0">
      <div className={cn("mt-1 h-2 w-2 rounded-full shrink-0", priorityColor)} />
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-ink uppercase tracking-wide">{type}</span>
            <span className="text-xs text-mute">•</span>
            <span className="text-xs text-mute font-medium">{location}</span>
            <span className="text-[10px] font-mono text-mute px-1 py-0.5 rounded border border-hairline bg-canvas-soft-2">{language}</span>
          </div>
          <span className="text-xs text-mute font-mono">{time}</span>
        </div>
        <p className="text-sm text-body line-clamp-1">{summary}</p>
      </div>
      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
        <button className="text-xs font-medium text-link">{viewLabel}</button>
      </div>
    </div>
  );
}

function PendingReport({
  report,
  onConfirm,
  onReject,
  onOpenReports
}: {
  report: Report;
  onConfirm: () => void;
  onReject: () => void;
  onOpenReports: () => void;
}) {
  const { t } = useLanguage();
  const priorityClass =
    report.priority === "critical"
      ? "bg-error/10 text-error border-error/20"
      : report.priority === "high"
      ? "bg-warning/10 text-warning border-warning/20"
      : report.priority === "medium"
      ? "bg-info/10 text-info border-info/20"
      : "bg-canvas-soft-2 text-mute border-hairline";

  return (
    <div className="p-4 hover:bg-canvas-soft transition-colors group space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={cn("text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border", priorityClass)}>
            {translatePriority(t, report.priority)}
          </span>
          <span className="text-[10px] font-semibold uppercase text-ink">
            {report.incidentType || t.commonUnclassified}
          </span>
          <span className="text-[10px] font-mono text-mute px-1.5 py-0.5 rounded border border-hairline bg-canvas-soft-2">
            {report.detectedLanguage}
          </span>
          {(report.needsHumanVerification || report.status === 'awaiting_verification' || report.status === 'needs_more_info') && (
            <span className="text-[10px] font-medium text-warning px-1.5 py-0.5 rounded bg-warning/10 border border-warning/20">
              {report.status === 'needs_more_info' ? t.dashNeedsMoreInfo : t.dashNeedsHumanVerification}
            </span>
          )}
          {(report.processingStatus === 'failed' || report.processingStatus === 'unavailable') && (
            <span className="text-[10px] font-mono text-error px-1.5 py-0.5 rounded bg-error/10 border border-error/20">
              AI {report.processingStatus}
            </span>
          )}
        </div>
        <span className="text-[10px] font-medium text-mute">
          {t.commonAiConf}: {(report.confidenceScore * 100).toFixed(0)}%
        </span>
      </div>
      <p className="text-sm text-ink italic line-clamp-2 leading-relaxed">
        &ldquo;{report.originalMessage}&rdquo;
      </p>
      <div className="text-[11px] text-mute flex flex-wrap gap-x-3 gap-y-0.5">
        <span><strong>{t.commonLocation}:</strong> {report.location || t.commonLocationUnknown}</span>
        {report.affectedPeople !== null && <span><strong>{t.commonAffected}:</strong> {report.affectedPeople}</span>}
        {report.injuredPeople !== null && <span><strong>{t.commonInjured}:</strong> {report.injuredPeople}</span>}
        {report.trappedPeople !== null && <span><strong>{t.commonTrapped}:</strong> {report.trappedPeople}</span>}
      </div>
      <p className="text-[11px] text-body line-clamp-2">
        <strong>{t.commonReason}:</strong> {report.priorityExplanation || t.dashAwaitingEvaluation}
      </p>
      <div className="flex gap-2">
        <button
          onClick={onConfirm}
          className="flex-1 bg-success/10 text-success text-xs font-medium py-1.5 rounded-sm hover:bg-success/20 transition-colors"
        >
          {t.commonConfirm}
        </button>
        <button
          onClick={onReject}
          className="flex-1 bg-error/10 text-error text-xs font-medium py-1.5 rounded-sm hover:bg-error/20 transition-colors"
        >
          {t.commonReject}
        </button>
        <button
          onClick={onOpenReports}
          className="px-2.5 bg-canvas-soft-2 border border-hairline text-ink text-xs font-medium py-1.5 rounded-sm hover:bg-canvas transition-colors"
        >
          {t.commonDetails}
        </button>
      </div>
    </div>
  );
}

function HealthItem({ label, status }: { label: string, status: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-mute">{label}</span>
      <div className="flex items-center gap-1.5 font-medium text-ink">
        <div className="h-1.5 w-1.5 rounded-full bg-success" />
        {status}
      </div>
    </div>
  );
}