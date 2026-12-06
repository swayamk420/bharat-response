"use client";

import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import type { Priority } from "@/types/emergency";
import type { VerifiedMapPoint } from "./mapHelpers";

const PRIORITY_COLORS: Record<Priority, string> = {
  critical: "#ee0000",
  high: "#f5a623",
  medium: "#0070f3",
  low: "#888888"
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function DisasterMap({
  points,
  heightClassName = "h-96"
}: {
  points: VerifiedMapPoint[];
  heightClassName?: string;
}) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [tileError, setTileError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const initMap = async () => {
      const container = containerRef.current;
      if (!container || mapRef.current) return;

      try {
        const L = (await import("leaflet")).default;
        if (cancelled || !container.isConnected) return;

        // Clear any stale Leaflet id if hot-reloaded
        const rawEl = container as HTMLDivElement & { _leaflet_id?: number };
        if (rawEl._leaflet_id) {
          delete rawEl._leaflet_id;
        }

        leafletRef.current = L;
        const map = L.map(container, {
          center: [22.9734, 78.6569],
          zoom: 5,
          scrollWheelZoom: true,
          zoomControl: false
        });
        L.control.zoom({
          zoomInTitle: t.mapZoomIn,
          zoomOutTitle: t.mapZoomOut
        }).addTo(map);
        mapRef.current = map;

        const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        });
        tileLayer.on("tileerror", () => {
          if (!cancelled) setTileError(true);
        });
        tileLayer.on("load", () => {
          if (!cancelled) setTileError(false);
        });
        tileLayer.addTo(map);

        const group = L.layerGroup().addTo(map);
        layerGroupRef.current = group;

        timer = setTimeout(() => {
          if (!cancelled && mapRef.current && container.isConnected) {
            mapRef.current.invalidateSize();
          }
        }, 60);

        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(() => {
            if (!cancelled && mapRef.current && container.isConnected) {
              mapRef.current.invalidateSize();
            }
          });
          observer.observe(container);
        }

        if (!cancelled) {
          setStatus("ready");
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
        }
      }
    };

    initMap();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      observer?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryToken]);

  // Keep Leaflet zoom control titles & aria-labels synchronized with active UI language
  useEffect(() => {
    const container = containerRef.current;
    if (!container || status !== "ready") return;
    const zoomInEl = container.querySelector<HTMLAnchorElement>(".leaflet-control-zoom-in");
    const zoomOutEl = container.querySelector<HTMLAnchorElement>(".leaflet-control-zoom-out");
    if (zoomInEl) {
      zoomInEl.setAttribute("title", t.mapZoomIn);
      zoomInEl.setAttribute("aria-label", t.mapZoomIn);
    }
    if (zoomOutEl) {
      zoomOutEl.setAttribute("title", t.mapZoomOut);
      zoomOutEl.setAttribute("aria-label", t.mapZoomOut);
    }
  }, [status, t.mapZoomIn, t.mapZoomOut]);

  // Synchronize verified markers whenever `points` or `status` changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    const L = leafletRef.current;
    if (!map || !group || !L || status !== "ready") return;

    group.clearLayers();

    for (const pt of points) {
      const color = PRIORITY_COLORS[pt.priority] || "#888888";
      const marker = L.circleMarker([pt.latitude, pt.longitude], {
        radius: pt.priority === "critical" ? 11 : pt.priority === "high" ? 9 : 7,
        color,
        fillColor: color,
        fillOpacity: 0.75,
        weight: 2
      });

      const popupHtml = `
        <div style="font-size:12px;line-height:1.4;">
          <p style="font-weight:700;text-transform:uppercase;margin:0 0 4px;">${escapeHtml(pt.title)} (${escapeHtml(pt.priority)})</p>
          <p style="margin:0 0 2px;">${escapeHtml(pt.locationName)}</p>
          <p style="margin:0 0 2px;">Affected: ${pt.affectedCount} · Status: ${escapeHtml(pt.status)}</p>
          <p style="font-family:monospace;font-size:10px;margin:0 0 6px;">${pt.latitude.toFixed(4)}, ${pt.longitude.toFixed(4)} (Verified)</p>
          <div style="border-top:1px solid #e5e7eb;padding-top:4px;display:flex;gap:8px;">
            <a href="/reports" style="color:#2563eb;text-decoration:underline;">Reports</a>
            <a href="/incidents" style="color:#2563eb;text-decoration:underline;">Incidents</a>
          </div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.addTo(group);
    }

    if (points.length === 1) {
      map.setView([points[0].latitude, points[0].longitude], 7, { animate: false });
    } else if (points.length > 1) {
      map.fitBounds(
        points.map((p) => [p.latitude, p.longitude] as [number, number]),
        { padding: [32, 32], maxZoom: 10 }
      );
    }
  }, [points, status]);

  return (
    <div
      className={cn(
        "w-full rounded-md overflow-hidden border border-hairline bg-canvas relative z-0",
        heightClassName
      )}
    >
      <div ref={containerRef} className="w-full h-full" />

      {status === "loading" && (
        <div className="absolute inset-0 z-[400] flex items-center justify-center bg-canvas/80 text-xs text-mute">
          {t.mapLoading}
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 z-[400] flex flex-col items-center justify-center gap-2 bg-canvas p-4 text-center">
          <p className="text-xs text-error">{t.mapError}</p>
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setRetryToken((tok) => tok + 1);
            }}
            className="px-3 py-1.5 rounded-sm bg-foreground text-background text-xs font-medium"
          >
            {t.mapRetry}
          </button>
        </div>
      )}

      {status === "ready" && points.length === 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[400] flex justify-center">
          <div className="rounded-sm border border-hairline bg-canvas/95 px-3 py-1.5 text-xs text-body shadow-sm">
            {t.mapNoVerifiedPoints}
          </div>
        </div>
      )}

      {tileError && (
        <div className="pointer-events-none absolute top-3 right-3 z-[400]">
          <div className="rounded-sm border border-warning/30 bg-warning/10 px-2.5 py-1 text-[11px] text-warning">
            {t.mapTileError}
          </div>
        </div>
      )}
    </div>
  );
}
