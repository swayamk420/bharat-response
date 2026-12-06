"use client";

import React, { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { DuplicateReviewPanel } from "@/components/operations/DuplicateReviewPanel";
import { ResourceRecommendationsPanel } from "@/components/operations/ResourceRecommendationsPanel";
import { AiPipelinePanel } from "@/components/operations/AiPipelinePanel";
import { AuditLogsPanel } from "@/components/operations/AuditLogsPanel";
import { SimulateNightPanel } from "@/components/operations/SimulateNightPanel";
import { cn } from "@/lib/utils";

type TabId = "duplicates" | "resources" | "pipeline" | "audit" | "simulate";

export default function OperationsPage() {
  const { reports } = useEmergency();
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabId>("duplicates");

  const counters = useMemo(() => {
    let pendingDupes = 0;
    let pendingResources = 0;
    let aiFlagged = 0;
    for (const r of reports) {
      pendingDupes += (r.duplicateCandidates || []).filter(
        (d) => d.decision === "pending" || d.decision === "under_review"
      ).length;
      pendingResources += (r.resourceRecommendations || []).filter(
        (rec) => rec.approvalStatus === "pending"
      ).length;
      if (r.needsHumanVerification || r.pipelineAudit?.flaggedForHumanReview) {
        aiFlagged += 1;
      }
    }
    return { pendingDupes, pendingResources, aiFlagged };
  }, [reports]);

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "duplicates", label: `${t.opsTabDuplicates} (${counters.pendingDupes})` },
    { id: "resources", label: `${t.opsTabResources} (${counters.pendingResources})` },
    { id: "pipeline", label: t.opsTabPipeline },
    { id: "audit", label: t.opsTabAudit },
    { id: "simulate", label: t.opsTabSimulate }
  ];

  return (
    <AppShell>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-mute mb-1">
            {t.opsEyebrow}
          </p>
          <h1 className="text-2xl font-semibold text-ink">{t.opsTitle}</h1>
          <p className="text-sm text-body">
            {t.opsSubtitle}
          </p>
        </div>
        <div className="flex gap-3 text-xs font-mono">
          <div className="bg-canvas border border-hairline rounded-sm px-3 py-2">
            <span className="text-mute block">{t.opsAiFlagged}</span>
            <span className="text-ink font-semibold">{counters.aiFlagged}</span>
          </div>
          <div className="bg-canvas border border-hairline rounded-sm px-3 py-2">
            <span className="text-mute block">{t.opsPendingDupes}</span>
            <span className="text-ink font-semibold">{counters.pendingDupes}</span>
          </div>
          <div className="bg-canvas border border-hairline rounded-sm px-3 py-2">
            <span className="text-mute block">{t.opsPendingResources}</span>
            <span className="text-ink font-semibold">{counters.pendingResources}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-hairline pb-3 mb-6">
        {tabs.map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setTab(tabItem.id)}
            className={cn(
              "px-3.5 py-2 rounded-sm text-xs font-medium transition-colors",
              tab === tabItem.id
                ? "bg-foreground text-background"
                : "bg-canvas border border-hairline text-body hover:text-ink"
            )}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {tab === "duplicates" && <DuplicateReviewPanel />}
      {tab === "resources" && <ResourceRecommendationsPanel />}
      {tab === "pipeline" && <AiPipelinePanel />}
      {tab === "audit" && <AuditLogsPanel />}
      {tab === "simulate" && <SimulateNightPanel />}
    </AppShell>
  );
}
