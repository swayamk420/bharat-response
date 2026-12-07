"use client";

import React, { useMemo } from "react";
import { AppShell } from "@/components/app-shell";
import { useLanguage } from "@/context/LanguageContext";
import { translatePriority } from "@/lib/i18n/translations";
import { runTrustBenchmark } from "@/lib/ai/trustBenchmark";

export default function TrustPage() {
  const { t } = useLanguage();
  const benchmark = useMemo(() => runTrustBenchmark(), []);

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-mute mb-1">
            {benchmark.version} · {benchmark.sampleSize}
          </p>
          <h1 className="text-2xl font-semibold text-ink">{t.trustTitle}</h1>
          <p className="text-sm text-body">
            {t.trustSubtitle}
          </p>
        </div>
      </div>

      <div className="mb-6 rounded-md border border-warning/30 bg-warning/10 p-4 text-xs text-ink">
        <strong>{t.trustScopePrefix}</strong> ({benchmark.sampleSize}) {t.trustScopeBody}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustSampleSize}</p>
          <h4 className="text-2xl font-bold text-ink">{benchmark.sampleSize}</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.schemaValidCount}/{benchmark.sampleSize} ({benchmark.schemaValidRate}%)
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustFieldAccuracy}</p>
          <h4 className="text-2xl font-bold text-success">{benchmark.fieldAccuracyRate}%</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.nonNullFieldsEvaluated}
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustHallucinationRate}</p>
          <h4 className="text-2xl font-bold text-warning">{benchmark.hallucinationRate}%</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.hallucinatedFields}/{benchmark.totalFieldsEvaluated}
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustNullPreservation}</p>
          <h4 className="text-2xl font-bold text-ink">{benchmark.nullPreservationRate}%</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.nullFieldsEvaluated} · {benchmark.priorityAgreementRate}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustLocationAccuracy}</p>
          <h4 className="text-2xl font-bold text-success">{benchmark.locationAccuracyRate}%</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.sampleSize} cases
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustPriorityAgreement}</p>
          <h4 className="text-2xl font-bold text-ink">{benchmark.priorityAgreementRate}%</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.sampleSize} cases
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustDuplicatePerformance}</p>
          <h4 className="text-2xl font-bold text-ink">{benchmark.duplicateAccuracyRate}%</h4>
          <p className="text-xs text-mute mt-1">
            P: {benchmark.duplicatePrecisionRate}% · R: {benchmark.duplicateRecallRate}% ({benchmark.duplicatePairCount})
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-5 shadow-sm">
          <p className="text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.trustFalsePositiveRate}</p>
          <h4 className="text-2xl font-bold text-warning">{benchmark.falsePositiveRate}%</h4>
          <p className="text-xs text-mute mt-1">
            {benchmark.hallucinationRate}% hallucination
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-canvas rounded-md border border-hairline p-6 shadow-sm space-y-2">
          <h3 className="font-semibold text-ink">{t.trustMethodologyTitle}</h3>
          <p className="text-sm text-body">
            {t.trustMethodologyBody}
          </p>
        </div>
        <div className="bg-canvas rounded-md border border-hairline p-6 shadow-sm space-y-2">
          <h3 className="font-semibold text-ink">{t.trustLimitationsTitle}</h3>
          <p className="text-sm text-body">{t.trustLimitationsBody}</p>
          <ul className="list-disc list-inside text-xs text-mute space-y-1">
            {benchmark.limitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-canvas rounded-md border border-hairline shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-hairline">
          <h3 className="font-semibold text-ink">{t.trustTableTitle}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-canvas-soft-2 text-mute uppercase font-mono">
              <tr>
                <th className="px-4 py-2.5">{t.trustColCase}</th>
                <th className="px-4 py-2.5">{t.trustColLanguage}</th>
                <th className="px-4 py-2.5">{t.trustColAiPriority}</th>
                <th className="px-4 py-2.5">{t.trustColHumanTruth}</th>
                <th className="px-4 py-2.5">{t.trustColKnownFields}</th>
                <th className="px-4 py-2.5">{t.trustColNullsPreserved}</th>
                <th className="px-4 py-2.5">{t.trustColHallucinations}</th>
                <th className="px-4 py-2.5">{t.trustColAuditorFlagged}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {benchmark.cases.map((c) => (
                <tr key={c.id} className="hover:bg-canvas-soft/60">
                  <td className="px-4 py-2.5 font-mono text-ink">{c.id}</td>
                  <td className="px-4 py-2.5 text-body">{c.language}</td>
                  <td className="px-4 py-2.5 font-mono uppercase">{translatePriority(t, c.aiPriority)}</td>
                  <td className="px-4 py-2.5 font-mono uppercase">{translatePriority(t, c.humanPriority)}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {c.nonNullMatched}/{c.nonNullTotal}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {c.nullPreserved}/{c.nullTotal}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {c.hallucinations > 0 ? (
                      <span className="text-error font-semibold">{c.hallucinations}</span>
                    ) : (
                      "0"
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono">{c.auditFlagged ? t.commonYes : t.commonNo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
