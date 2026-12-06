"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ScrollText, AlertCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface VerificationLogEntry {
  id: string;
  incidentId: string;
  externalId: string | null;
  action: string;
  operatorId: string;
  previousData: Record<string, unknown> | null;
  updatedData: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
}

export function AuditLogsPanel() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState<VerificationLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  useEffect(() => {
    let active = true;
    fetch("/api/audit-logs?limit=150")
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) throw new Error(`Failed to fetch audit logs (${res.status})`);
        const data = await res.json();
        setLogs(Array.isArray(data.verificationLogs) ? data.verificationLogs : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load audit logs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (actionFilter !== "all" && l.action !== actionFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          l.operatorId.toLowerCase().includes(q) ||
          l.incidentId.toLowerCase().includes(q) ||
          (l.externalId || "").toLowerCase().includes(q) ||
          (l.reason || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, actionFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id="audit-logs-search"
          name="auditSearch"
          aria-label={t.auditSearchPlaceholder}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.auditSearchPlaceholder}
          className="flex-1 bg-canvas border border-hairline rounded-sm px-3 py-2 text-sm text-ink"
        />
        <select
          id="audit-logs-action-filter"
          name="actionFilter"
          aria-label={t.auditAllEvents}
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="bg-canvas border border-hairline rounded-sm px-3 py-2 text-sm text-ink"
        >
          <option value="all">{t.auditAllEvents}</option>
          <option value="created">{t.auditEventCreated}</option>
          <option value="confirmed">{t.auditEventConfirmed}</option>
          <option value="edited">{t.auditEventEdited}</option>
          <option value="rejected">{t.auditEventRejected}</option>
          <option value="requested_info">{t.auditEventRequestedInfo}</option>
          <option value="duplicate_decided">{t.auditEventDuplicateDecided}</option>
          <option value="resource_decided">{t.auditEventResourceDecided}</option>
          <option value="priority_changed">{t.auditEventPriorityChanged}</option>
          <option value="ai_analyzed">{t.auditEventAiAnalyzed}</option>
        </select>
      </div>

      <div className="bg-canvas rounded-md border border-hairline shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-mute">{t.auditLoading}</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-error flex items-center justify-center gap-2">
            <AlertCircle size={16} /> {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-body">
            <ScrollText size={24} className="mx-auto mb-2 text-mute" />
            {t.auditEmpty}
          </div>
        ) : (
          <div className="divide-y divide-hairline max-h-[520px] overflow-y-auto">
            {filtered.map((log) => (
              <div key={log.id} className="p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold uppercase px-2 py-0.5 rounded-sm bg-canvas-soft-2 border border-hairline text-ink">
                      {log.action}
                    </span>
                    <span className="font-mono text-ink">
                      {log.externalId || log.incidentId}
                    </span>
                    <span className="text-mute">{t.auditBy} {log.operatorId}</span>
                  </div>
                  <span className="font-mono text-mute">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                {log.reason && <p className="text-body">{t.commonReason}: {log.reason}</p>}
                {(log.previousData || log.updatedData) && (
                  <p className="font-mono text-[11px] text-mute">
                    {log.previousData ? `Prev: ${JSON.stringify(log.previousData)}` : ""}{" "}
                    {log.updatedData ? `→ Next: ${JSON.stringify(log.updatedData)}` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
