"use client";

import React, { useEffect, useState } from "react";
import { PROMPT_VERSIONS } from "@/lib/ai/prompts";
import { useLanguage } from "@/context/LanguageContext";
import { Cpu, AlertCircle } from "lucide-react";

interface AiLogEntry {
  id: string;
  incidentId: string | null;
  stage: string;
  promptVersion: string;
  status: string;
  summary: Record<string, unknown>;
  errorMessage: string | null;
  createdAt: string;
}

export function AiPipelinePanel() {
  const { t } = useLanguage();
  const [aiLogs, setAiLogs] = useState<AiLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/audit-logs?limit=100")
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          throw new Error(`Unable to load AI pipeline logs (${res.status})`);
        }
        const data = await res.json();
        setAiLogs(Array.isArray(data.aiLogs) ? data.aiLogs : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load AI logs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const agents = [
    { name: t.pipeAgent1Name, version: PROMPT_VERSIONS.extractor, role: t.pipeAgent1Role },
    { name: t.pipeAgent2Name, version: PROMPT_VERSIONS.prioritizer, role: t.pipeAgent2Role },
    { name: t.pipeAgent3Name, version: PROMPT_VERSIONS.deduper, role: t.pipeAgent3Role },
    { name: t.pipeAgent4Name, version: PROMPT_VERSIONS.planner, role: t.pipeAgent4Role },
    { name: t.pipeAgent5Name, version: PROMPT_VERSIONS.auditor, role: t.pipeAgent5Role }
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {agents.map((a) => (
          <div key={a.name} className="bg-canvas rounded-md border border-hairline p-4 space-y-1.5 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Cpu size={14} className="text-mute shrink-0" />
              <span>{a.name}</span>
            </div>
            <p className="text-[11px] font-mono text-link">{a.version}</p>
            <p className="text-xs text-body">{a.role}</p>
          </div>
        ))}
      </div>

      <div className="bg-canvas rounded-md border border-hairline shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">{t.pipeLogsTitle}</h3>
          <span className="text-xs font-mono text-mute">{aiLogs.length} {t.pipeEntries}</span>
        </div>

        {loading ? (
          <div className="p-6 text-center text-sm text-mute">{t.pipeLoading}</div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-error flex items-center justify-center gap-2">
            <AlertCircle size={16} /> {error}
          </div>
        ) : aiLogs.length === 0 ? (
          <div className="p-6 text-center text-sm text-body">{t.pipeEmpty}</div>
        ) : (
          <div className="divide-y divide-hairline max-h-[420px] overflow-y-auto">
            {aiLogs.map((log) => (
              <div key={log.id} className="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold uppercase text-ink">{log.stage}</span>
                    <span className="font-mono text-mute">{log.promptVersion}</span>
                    <span
                      className={
                        log.status === "completed"
                          ? "px-1.5 py-0.5 rounded bg-success/10 text-success font-mono"
                          : "px-1.5 py-0.5 rounded bg-error/10 text-error font-mono"
                      }
                    >
                      {log.status}
                    </span>
                  </div>
                  <p className="text-mute font-mono">
                    {t.pipeIncidentPrefix}: {log.incidentId || "N/A"}
                    {log.errorMessage ? ` · ${log.errorMessage}` : ""}
                  </p>
                </div>
                <span className="text-mute font-mono shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
