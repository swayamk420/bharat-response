"use client";

import React from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { Report } from "@/types/emergency";
import { X, CheckCircle } from "lucide-react";

interface Props {
  report: Report | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ConfirmReportModal({ report, isOpen, onClose }: Props) {
  const { confirmReport } = useEmergency();
  const { t } = useLanguage();
  if (!isOpen || !report) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-canvas w-full max-w-lg rounded-md border border-hairline shadow-xl">
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{t.modalConfirmTitle}</h2>
          <button onClick={onClose} aria-label={t.commonClose} className="text-mute hover:text-ink"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-body">
            {t.modalConfirmBody}
          </p>
          <div className="bg-canvas-soft-2 p-3 rounded-sm border border-hairline">
            <p className="text-xs font-mono text-mute mb-1">{t.commonOriginalMessage}</p>
            <p className="text-sm text-ink italic">&ldquo;{report.originalMessage}&rdquo;</p>
          </div>
        </div>
        <div className="px-6 py-4 border-t border-hairline flex justify-end gap-3 bg-canvas-soft">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-body hover:text-ink">{t.commonCancel}</button>
          <button
            onClick={() => { confirmReport(report.id); onClose(); }}
            className="bg-success text-white text-sm font-medium px-4 py-2 rounded-sm hover:bg-success/90 flex items-center gap-2"
          >
            <CheckCircle size={16} /> {t.modalConfirmBtn}
          </button>
        </div>
      </div>
    </div>
  );
}