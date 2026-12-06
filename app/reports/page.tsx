"use client";

import React, { useState, useMemo } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translatePriority, translateReportStatus } from "@/lib/i18n/translations";
import { AppShell } from "@/components/app-shell";
import { Report } from "@/types/emergency";
import { EditReportModal } from "@/components/modals/EditReportModal";
import { cn } from "@/lib/utils";

export default function ReportsPage() {
  const { reports } = useEmergency();
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [editingReport, setEditingReport] = useState<Report | null>(null);

  const filteredReports = useMemo(() => {
    const priorityRank: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
    return reports.filter(r => {
      if (search && !r.originalMessage.toLowerCase().includes(search.toLowerCase()) && !r.location?.toLowerCase().includes(search.toLowerCase())) return false;
      if (priorityFilter !== "all" && r.priority !== priorityFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (languageFilter !== "all" && r.detectedLanguage !== languageFilter) return false;
      return true;
    }).sort(
      (a, b) =>
        (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [reports, search, priorityFilter, statusFilter, languageFilter]);

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink">{t.reportsTitle}</h1>
        <p className="text-sm text-body">{t.reportsSubtitle}</p>
      </div>

      <div className="bg-canvas rounded-md border border-hairline p-4 mb-6 flex flex-col md:flex-row gap-4">
        <input
          id="reports-search"
          name="search"
          aria-label={t.reportsSearchPlaceholder}
          type="text"
          placeholder={t.reportsSearchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
        />
        <select id="reports-priority-filter" name="priorityFilter" aria-label={t.reportsAllPriorities} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink">
          <option value="all">{t.reportsAllPriorities}</option>
          <option value="critical">{t.priorityCritical}</option>
          <option value="high">{t.priorityHigh}</option>
          <option value="medium">{t.priorityMedium}</option>
          <option value="low">{t.priorityLow}</option>
        </select>
        <select id="reports-status-filter" name="statusFilter" aria-label={t.reportsAllStatuses} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink">
          <option value="all">{t.reportsAllStatuses}</option>
          <option value="awaiting_verification">{t.statusAwaitingVerification}</option>
          <option value="needs_more_info">{t.statusNeedsMoreInfo}</option>
          <option value="verified">{t.statusVerified}</option>
          <option value="rejected">{t.statusRejected}</option>
        </select>
        <select id="reports-language-filter" name="languageFilter" aria-label={t.reportsAllLanguages} value={languageFilter} onChange={(e) => setLanguageFilter(e.target.value)} className="bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink">
          <option value="all">{t.reportsAllLanguages}</option>
          <option value="English">{t.langEnglish}</option>
          <option value="Hindi">{t.langHindi}</option>
          <option value="Romanized Hindi">{t.langRomanizedHindi}</option>
          <option value="Bengali">{t.langBengali}</option>
          <option value="Romanized Bengali">{t.langRomanizedBengali}</option>
          <option value="Mixed">{t.langMixed}</option>
        </select>
      </div>

      <div className="space-y-4">
        {filteredReports.length === 0 ? (
          <div className="bg-canvas rounded-md border border-hairline p-8 text-center text-sm text-body">
            {t.reportsEmpty}
          </div>
        ) : (
          filteredReports.map(report => (
          <div key={report.id} className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={cn("text-xs font-bold uppercase px-2 py-0.5 rounded-sm", report.priority === 'critical' ? 'bg-error/10 text-error' : report.priority === 'high' ? 'bg-warning/10 text-warning' : 'bg-canvas-soft-2 text-ink')}>{translatePriority(t, report.priority)}</span>
                <span className="text-xs font-semibold uppercase text-ink">{report.incidentType || t.commonUnclassified}</span>
                <span className="text-xs font-mono text-mute">{report.externalId || report.id}</span>
                <span className="text-[11px] font-mono text-mute">{t.commonAiConf}: {(report.confidenceScore * 100).toFixed(0)}%</span>
                {(report.status === 'awaiting_verification' || report.status === 'needs_more_info') && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-sm bg-warning/10 text-warning border border-warning/20">
                    {report.status === 'needs_more_info' ? t.reportsNeedsMoreInfo : t.reportsNeedsHumanVerification}
                  </span>
                )}
                {(report.processingStatus === 'failed' || report.processingStatus === 'unavailable') && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-sm bg-error/10 text-error border border-error/20">
                    AI {report.processingStatus}
                  </span>
                )}
              </div>
              <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", report.status === 'verified' ? 'bg-success/10 text-success' : report.status === 'rejected' ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning')}>
                {translateReportStatus(t, report.status)}
              </span>
            </div>
            <p className="text-sm text-ink italic mb-2">&ldquo;{report.originalMessage}&rdquo;</p>
            <p className="text-xs text-body mb-2">
              <strong>{t.reportsPriorityReason}:</strong> {report.priorityExplanation || t.reportsAwaitingPriorityReview}
            </p>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-xs text-mute mb-4">
              <div><strong>{t.commonLanguage}:</strong> {report.detectedLanguage}</div>
              <div><strong>{t.commonLocation}:</strong> {report.location || t.commonLocationUnknown}</div>
              <div><strong>{t.commonAffected}:</strong> {report.affectedPeople ?? t.commonUnknown}</div>
              <div><strong>{t.commonInjured}:</strong> {report.injuredPeople ?? t.commonUnknown}</div>
              <div><strong>{t.commonTrapped}:</strong> {report.trappedPeople ?? t.commonUnknown}</div>
            </div>
            <button
              onClick={() => setEditingReport(report)}
              className="text-xs font-medium text-link hover:underline"
            >
              {t.reportsViewDetailsEdit}
            </button>
          </div>
          ))
        )}
      </div>

      <EditReportModal report={editingReport} isOpen={!!editingReport} onClose={() => setEditingReport(null)} />
    </AppShell>
  );
}