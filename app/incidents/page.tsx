"use client";

import React from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { AppShell } from "@/components/app-shell";
import { cn } from "@/lib/utils";

export default function IncidentsPage() {
  const { incidents, updateIncidentStatus } = useEmergency();
  const { t } = useLanguage();

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink">{t.incidentsTitle}</h1>
        <p className="text-sm text-body">{t.incidentsSubtitle}</p>
      </div>

      <div className="space-y-4">
        {incidents.length === 0 ? (
          <div className="bg-canvas rounded-md border border-hairline p-8 text-center text-body">
            {t.incidentsEmpty}
          </div>
        ) : (
          incidents.map(inc => (
            <div key={inc.id} className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold uppercase text-ink">{inc.incidentType}</span>
                  <span className="text-xs font-mono text-mute">{inc.id}</span>
                </div>
                <div className="flex items-center gap-2">
                <span className={cn(
                  "h-2 w-2 rounded-full",
                  inc.status === 'active' ? "bg-error status-pulse" : inc.status === 'in_progress' ? "bg-warning" : "bg-success"
                )} />
                <select
                  id={`incident-status-${inc.id}`}
                  name={`incidentStatus-${inc.id}`}
                  aria-label={`Status for incident ${inc.id}`}
                  value={inc.status}
                  onChange={(e) =>
                    updateIncidentStatus(
                      inc.id,
                      e.target.value as "active" | "in_progress" | "resolved"
                    )
                  }
                  className={cn(
                    "text-xs bg-canvas-soft-2 border border-hairline rounded-sm p-1",
                    inc.status === 'active' ? "text-error" : inc.status === 'in_progress' ? "text-warning" : "text-success"
                  )}
                >
                  <option value="active">{t.incidentStatusActive}</option>
                  <option value="in_progress">{t.incidentStatusInProgress}</option>
                  <option value="resolved">{t.incidentStatusResolved}</option>
                </select>
              </div>
              </div>
              <p className="text-sm text-body mb-2">{inc.summary}</p>
              <div className="grid grid-cols-3 gap-4 text-xs text-mute">
                <div><strong>{t.commonLocation}:</strong> {inc.verifiedLocation}</div>
                <div><strong>{t.commonAffected}:</strong> {inc.affectedCount}</div>
                <div><strong>{t.incidentsReportedLabel}:</strong> {new Date(inc.reportedAt).toLocaleString()}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}