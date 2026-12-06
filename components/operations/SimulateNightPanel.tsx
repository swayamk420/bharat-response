"use client";

import React, { useEffect, useMemo, useState } from "react";
import DisasterMap from "@/components/map/DisasterMap";
import { useLanguage } from "@/context/LanguageContext";
import type { VerifiedMapPoint } from "@/components/map/mapHelpers";
import { Play, Pause, RotateCcw, Radio } from "lucide-react";

interface ReplayEvent {
  step: number;
  simTime: string;
  kind: "report" | "priority" | "duplicate" | "resource" | "verified";
  title: string;
  detail: string;
  mapPoint?: VerifiedMapPoint;
}

const SIMULATE_NIGHT_TIMELINE: ReplayEvent[] = [
  {
    step: 1,
    simTime: "22:05 IST",
    kind: "report",
    title: "[SIMULATED] Citizen Report Received — Kankarbagh",
    detail: "Synthetic report SIM-001: 'Water rising rapidly in Sector 4, 3 elderly trapped.' Initial status: awaiting_verification, location: unverified."
  },
  {
    step: 2,
    simTime: "22:07 IST",
    kind: "priority",
    title: "[SIMULATED] AI Prioritizer & Auditor — Critical Priority",
    detail: "Assigned CRITICAL based on explicit trapped count (3). Flagged for operator location verification."
  },
  {
    step: 3,
    simTime: "22:11 IST",
    kind: "duplicate",
    title: "[SIMULATED] Potential Duplicate Detected (SIM-002)",
    detail: "SIM-002 reports 'Flooding near Kankarbagh Main Rd'. Deduper flags 84% match (same type + proximity); held for operator review, NOT auto-merged."
  },
  {
    step: 4,
    simTime: "22:13 IST",
    kind: "resource",
    title: "[SIMULATED] AI Resource Suggestions Generated",
    detail: "Suggested: Rescue Boat (Qty: 1, 88% conf) & Medical Team (Qty: 1, 82% conf). Inventory: Availability unknown. No automatic dispatch."
  },
  {
    step: 5,
    simTime: "22:16 IST",
    kind: "verified",
    title: "[SIMULATED] Operator Confirmed Report & Location",
    detail: "Operator verified SIM-001 and confirmed coordinates (25.5941, 85.1376). Incident now plotted on the replay map.",
    mapPoint: {
      id: "SIM-001",
      title: "[SIMULATED] Flood — Kankarbagh",
      locationName: "Kankarbagh, Patna (Simulated)",
      priority: "critical",
      status: "verified",
      affectedCount: 3,
      latitude: 25.5941,
      longitude: 85.1376
    }
  }
];

export function SimulateNightPanel() {
  const { t } = useLanguage();
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);

  useEffect(() => {
    if (!playing) return;
    if (cursor >= SIMULATE_NIGHT_TIMELINE.length) {
      return;
    }
    const intervalMs = Math.round(1800 / speed);
    const timer = setTimeout(() => {
      setCursor((c) => {
        const next = Math.min(c + 1, SIMULATE_NIGHT_TIMELINE.length);
        if (next >= SIMULATE_NIGHT_TIMELINE.length) {
          setPlaying(false);
        }
        return next;
      });
    }, intervalMs);
    return () => clearTimeout(timer);
  }, [playing, cursor, speed]);

  const visibleEvents = useMemo(() => SIMULATE_NIGHT_TIMELINE.slice(0, cursor), [cursor]);
  const mapPoints = useMemo(
    () =>
      visibleEvents
        .map((e) => e.mapPoint)
        .filter((p): p is VerifiedMapPoint => Boolean(p)),
    [visibleEvents]
  );

  const handleRestart = () => {
    setPlaying(false);
    setCursor(0);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-sm border border-warning/30 bg-warning/10 p-3 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio size={15} className="text-warning shrink-0" />
          <span>
            <strong>{t.simBannerPrefix}</strong> {t.simBannerText}
          </span>
        </div>
        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-canvas border border-hairline">
          {t.simStep} {cursor} / {SIMULATE_NIGHT_TIMELINE.length}
        </span>
      </div>

      <div className="bg-canvas rounded-md border border-hairline p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (cursor >= SIMULATE_NIGHT_TIMELINE.length) setCursor(0);
              setPlaying((p) => !p);
            }}
            className="px-3 py-1.5 rounded-sm bg-foreground text-background text-xs font-medium flex items-center gap-1.5 hover:opacity-90"
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? t.simPause : cursor === 0 ? t.simPlay : t.simResume}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="px-3 py-1.5 rounded-sm bg-canvas-soft-2 border border-hairline text-xs font-medium text-ink flex items-center gap-1.5 hover:bg-canvas"
          >
            <RotateCcw size={14} /> {t.simRestart}
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-mute font-mono">{t.simSpeed}:</span>
          {([1, 2, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={
                speed === s
                  ? "px-2 py-1 rounded-sm bg-foreground text-background font-mono"
                  : "px-2 py-1 rounded-sm bg-canvas-soft-2 border border-hairline text-ink font-mono"
              }
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-canvas rounded-md border border-hairline p-4 space-y-3 shadow-sm">
          <h3 className="text-sm font-semibold text-ink">{t.simTimelineTitle}</h3>
          {visibleEvents.length === 0 ? (
            <p className="text-xs text-mute py-8 text-center">
              {t.simTimelineEmpty}
            </p>
          ) : (
            <div className="space-y-2.5">
              {visibleEvents.map((ev) => (
                <div
                  key={ev.step}
                  className="rounded-sm border border-hairline bg-canvas-soft-2 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono text-mute">
                    <span>{ev.simTime}</span>
                    <span className="uppercase">
                      {ev.kind === "report"
                        ? t.simKindReport
                        : ev.kind === "priority"
                        ? t.simKindPriority
                        : ev.kind === "duplicate"
                        ? t.simKindDuplicate
                        : ev.kind === "resource"
                        ? t.simKindResource
                        : t.simKindVerified}
                    </span>
                  </div>
                  <p className="font-semibold text-ink">{ev.title}</p>
                  <p className="text-body">{ev.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-canvas rounded-md border border-hairline p-4 space-y-3 shadow-sm">
          <h3 className="text-sm font-semibold text-ink">
            {t.simMapHeading} ({mapPoints.length} {t.simMapPlotted})
          </h3>
          <div className="h-72 w-full rounded-sm overflow-hidden border border-hairline">
            <DisasterMap points={mapPoints} />
          </div>
        </div>
      </div>
    </div>
  );
}
