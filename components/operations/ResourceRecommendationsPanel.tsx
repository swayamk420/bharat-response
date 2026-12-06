"use client";

import React, { useMemo, useState } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translatePriority } from "@/lib/i18n/translations";
import type { ResourceApprovalStatus } from "@/types/emergency";
import { PackageCheck, ShieldAlert } from "lucide-react";

export function ResourceRecommendationsPanel() {
  const { reports, decideResourceRecommendation } = useEmergency();
  const { t } = useLanguage();
  const [filter, setFilter] = useState<"all" | ResourceApprovalStatus>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editQty, setEditQty] = useState("");
  const [editNote, setEditNote] = useState("");

  const recommendations = useMemo(() => {
    const items: Array<{
      reportId: string;
      reportRef: string;
      incidentType: string | null;
      priority: string;
      location: string | null;
      id: string;
      resourceName: string;
      reason: string;
      requiredQuantity: number | null;
      availabilityStatus: string;
      confidence: number;
      approvalStatus: ResourceApprovalStatus;
      missingInfo: string[];
      operatorNote?: string | null;
    }> = [];

    for (const r of reports) {
      for (const rec of r.resourceRecommendations || []) {
        items.push({
          reportId: r.id,
          reportRef: r.externalId || r.id,
          incidentType: r.incidentType,
          priority: r.priority,
          location: r.location,
          id: rec.id,
          resourceName: rec.resourceName,
          reason: rec.reason,
          requiredQuantity: rec.requiredQuantity,
          availabilityStatus: rec.availabilityStatus,
          confidence: rec.confidence,
          approvalStatus: rec.approvalStatus,
          missingInfo: rec.missingInfo || [],
          operatorNote: rec.operatorNote
        });
      }
    }

    return items.filter((i) => filter === "all" || i.approvalStatus === filter);
  }, [reports, filter]);

  const startEdit = (item: (typeof recommendations)[number]) => {
    setEditingId(item.id);
    setEditName(item.resourceName);
    setEditQty(item.requiredQuantity !== null ? String(item.requiredQuantity) : "");
    setEditNote(item.operatorNote || "");
  };

  const saveEdit = (reportId: string, recId: string) => {
    const qty = editQty.trim() ? Number(editQty) : null;
    decideResourceRecommendation(reportId, recId, {
      editedName: editName.trim() || undefined,
      editedQuantity: qty !== null && Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : null,
      operatorNote: editNote.trim() || null
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-sm border border-error/30 bg-error/10 p-3 text-xs text-ink flex items-center gap-2">
        <ShieldAlert size={15} className="text-error shrink-0" />
        <span>
          <strong>{t.resBannerPrefix}</strong> {t.resBannerText}
        </span>
      </div>

      <div className="flex justify-end">
        <select
          id="resource-recommendations-filter"
          name="resourceFilter"
          aria-label={t.resAllRecs}
          value={filter}
          onChange={(e) => setFilter(e.target.value as "all" | ResourceApprovalStatus)}
          className="bg-canvas border border-hairline rounded-sm px-3 py-2 text-sm text-ink"
        >
          <option value="all">{t.resAllRecs}</option>
          <option value="pending">{t.resPendingReview}</option>
          <option value="approved">{t.resApproved}</option>
          <option value="rejected">{t.resRejected}</option>
        </select>
      </div>

      {recommendations.length === 0 ? (
        <div className="bg-canvas rounded-md border border-hairline p-8 text-center text-sm text-body">
          <PackageCheck size={24} className="mx-auto mb-2 text-mute" />
          {t.resEmpty}
        </div>
      ) : (
        <div className="space-y-3">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="bg-canvas rounded-md border border-hairline p-4 space-y-3 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{rec.resourceName}</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-sm bg-canvas-soft-2 border border-hairline text-mute">
                    {t.resQty}: {rec.requiredQuantity ?? t.commonUnknown}
                  </span>
                  <span className="text-xs font-mono text-mute">
                    {t.resConfidence}: {(rec.confidence * 100).toFixed(0)}%
                  </span>
                </div>
                <span className="text-xs font-mono uppercase px-2 py-0.5 rounded-full bg-canvas-soft-2 border border-hairline text-ink">
                  {rec.approvalStatus === "approved" ? t.resApproved : rec.approvalStatus === "rejected" ? t.resRejected : t.dupPending}
                </span>
              </div>

              <div className="text-xs text-body space-y-1">
                <p>
                  <strong>{t.resIncidentLabel}:</strong> {rec.reportRef} ({rec.incidentType || t.commonUnclassified} ·{" "}
                  <span className="uppercase">{translatePriority(t, rec.priority)}</span> · {rec.location || t.commonLocationUnknown})
                </p>
                <p>
                  <strong>{t.commonReason}:</strong> {rec.reason}
                </p>
                <p className="text-mute">
                  <strong>{t.resInventoryStatus}:</strong> {rec.availabilityStatus}
                </p>
                {rec.missingInfo.length > 0 && (
                  <p className="text-warning">
                    <strong>{t.resMissingInfo}:</strong> {rec.missingInfo.join("; ")}
                  </p>
                )}
                {rec.operatorNote && (
                  <p className="text-ink">
                    <strong>{t.resOperatorNote}:</strong> {rec.operatorNote}
                  </p>
                )}
              </div>

              {editingId === rec.id ? (
                <div className="bg-canvas-soft-2 border border-hairline rounded-sm p-3 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      id={`rec-edit-name-${rec.id}`}
                      name={`resourceName-${rec.id}`}
                      aria-label={t.resNamePlaceholder}
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder={t.resNamePlaceholder}
                      className="bg-canvas border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
                    />
                    <input
                      id={`rec-edit-qty-${rec.id}`}
                      name={`resourceQuantity-${rec.id}`}
                      aria-label={t.resQtyPlaceholder}
                      type="number"
                      min="1"
                      value={editQty}
                      onChange={(e) => setEditQty(e.target.value)}
                      placeholder={t.resQtyPlaceholder}
                      className="bg-canvas border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
                    />
                  </div>
                  <input
                    id={`rec-edit-note-${rec.id}`}
                    name={`resourceNote-${rec.id}`}
                    aria-label={t.resNotePlaceholder}
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder={t.resNotePlaceholder}
                    className="w-full bg-canvas border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(rec.reportId, rec.id)}
                      className="px-3 py-1 rounded-sm text-xs font-medium bg-foreground text-background"
                    >
                      {t.resSaveEdit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1 rounded-sm text-xs text-mute hover:text-ink"
                    >
                      {t.commonCancel}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      decideResourceRecommendation(rec.reportId, rec.id, { approvalStatus: "approved" })
                    }
                    className="px-3 py-1.5 rounded-sm text-xs font-medium bg-success/10 text-success border border-success/20 hover:bg-success/20"
                  >
                    {t.resApproveBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(rec)}
                    className="px-3 py-1.5 rounded-sm text-xs font-medium bg-canvas-soft-2 text-ink border border-hairline hover:bg-canvas"
                  >
                    {t.commonEdit}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      decideResourceRecommendation(rec.reportId, rec.id, { approvalStatus: "rejected" })
                    }
                    className="px-3 py-1.5 rounded-sm text-xs font-medium bg-error/10 text-error border border-error/20 hover:bg-error/20"
                  >
                    {t.commonReject}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
