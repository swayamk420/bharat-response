"use client";

import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

interface Props {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lon: number) => void;
}

export default function LocationPickerMap({ latitude, longitude, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const onChangeRef = useRef(onChange);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [tileError, setTileError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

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

        const rawEl = container as HTMLDivElement & { _leaflet_id?: number };
        if (rawEl._leaflet_id) {
          delete rawEl._leaflet_id;
        }

        leafletRef.current = L;
        const map = L.map(container, {
          center: [22.9734, 78.6569],
          zoom: 4,
          scrollWheelZoom: true
        });
        mapRef.current = map;

        const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        });
        tileLayer.on("tileerror", () => {
          if (!cancelled) setTileError(true);
        });
        tileLayer.on("load", () => {
          if (!cancelled) setTileError(false);
        });
        tileLayer.addTo(map);

        map.on("click", (e) => {
          onChangeRef.current(
            Number(e.latlng.lat.toFixed(6)),
            Number(e.latlng.lng.toFixed(6))
          );
        });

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
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [retryToken]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L || status !== "ready") return;

    if (latitude === null || longitude === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const pinIcon = L.divIcon({
        className: "bharat-pin-icon",
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#0070f3;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);cursor:grab;"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });

      const marker = L.marker([latitude, longitude], {
        draggable: true,
        icon: pinIcon
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }

    map.setView([latitude, longitude], Math.max(map.getZoom(), 11), { animate: true });
  }, [latitude, longitude, status]);

  return (
    <div className="w-full h-56 sm:h-64 rounded-sm overflow-hidden border border-hairline bg-canvas relative z-0">
      <div ref={containerRef} className="w-full h-full" />

      {status === "loading" && (
        <div className="absolute inset-0 z-[400] flex items-center justify-center bg-canvas/80 text-xs text-mute">
          Loading interactive map...
        </div>
      )}

      {status === "ready" && tileError && (
        <div className="absolute top-2 left-2 right-2 z-[400] rounded-sm border border-warning/30 bg-canvas/95 px-2.5 py-1.5 text-[11px] text-warning shadow-sm">
          Map tiles are temporarily unavailable; you can still click the map or enter coordinates manually.
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 z-[400] flex flex-col items-center justify-center gap-2 bg-canvas p-4 text-center">
          <p className="text-xs text-error">Unable to load map pin picker.</p>
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setRetryToken((t) => t + 1);
            }}
            className="px-3 py-1 rounded-sm bg-foreground text-background text-xs font-medium"
          >
            Retry Map
          </button>
        </div>
      )}
    </div>
  );
}
