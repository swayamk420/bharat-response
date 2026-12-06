"use client";

import React, { useState } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { Report } from "@/types/emergency";
import { X, XCircle } from "lucide-react";

interface Props {
  report: Report | null;
  isOpen: boolean;
  onClose: () => void;
}

export function RejectReportModal({ report, isOpen, onClose }: Props) {
  const { rejectReport } = useEmergency();
  const { t } = useLanguage();
  const [reason, setReason] = useState("");

  if (!isOpen || !report) return null;

  const handleReject = () => {
    if (!reason.trim()) return;
    rejectReport(report.id, reason);
    onClose();
    setReason("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-canvas w-full max-w-lg rounded-md border border-hairline shadow-xl">
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{t.modalRejectTitle}</h2>
          <button onClick={onClose} aria-label={t.commonClose} className="text-mute hover:text-ink"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-body">
            {t.modalRejectBody}
          </p>
          <div className="bg-canvas-soft-2 p-3 rounded-sm border border-hairline">
            <p className="text-xs font-mono text-mute mb-1">{t.commonOriginalMessage}</p>
            <p className="text-sm text-ink italic">&ldquo;{report.originalMessage}&rdquo;</p>
          </div>
          <div>
            <label htmlFor="reject-report-reason" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.modalRejectReasonLabel}</label>
            <textarea
              id="reject-report-reason"
              name="rejectionReason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-3 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              rows={3}
              placeholder={t.modalRejectPlaceholder}
            />
          </div>
        </div>
        <div className="px-6 py-4 border-t border-hairline flex justify-end gap-3 bg-canvas-soft">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-body hover:text-ink">{t.commonCancel}</button>
          <button
            onClick={handleReject}
            disabled={!reason.trim()}
            className="bg-error text-white text-sm font-medium px-4 py-2 rounded-sm hover:bg-error/90 flex items-center gap-2 disabled:opacity-50"
          >
            <XCircle size={16} /> {t.modalRejectBtn}
          </button>
        </div>
      </div>
    </div>
  );
}