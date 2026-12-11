"use client";

import React from "react";
import { MapPin, Navigation } from "lucide-react";
import { requestBrowserLocation } from "@/lib/geolocation";
import LocationPickerMap from "@/components/map/LocationPickerMap";
import { useLanguage } from "@/context/LanguageContext";

interface LocationPinSectionProps {
  mode: "ai" | "manual";
  location: string;
  onLocationChange: (val: string) => void;
  pinLat: number | null;
  pinLon: number | null;
  onPinChange: (lat: number | null, lon: number | null) => void;
  showMapPicker: boolean;
  onToggleMapPicker: () => void;
  onOpenMapPicker: () => void;
  geoMessage: string;
  onGeoMessageChange: (msg: string) => void;
}

/**
 * Shared location text and interactive map-pin picker for NewReportModal.
 */
export function LocationPinSection({
  mode,
  location,
  onLocationChange,
  pinLat,
  pinLon,
  onPinChange,
  showMapPicker,
  onToggleMapPicker,
  onOpenMapPicker,
  geoMessage,
  onGeoMessageChange
}: LocationPinSectionProps) {
  const { t } = useLanguage();

  const handleUseMyLocation = async () => {
    onGeoMessageChange("Requesting explicit browser location permission...");
    const outcome = await requestBrowserLocation();
    if (outcome.ok) {
      onPinChange(outcome.latitude, outcome.longitude);
      onOpenMapPicker();
    }
    onGeoMessageChange(outcome.message);
  };

  return (
    <div className="bg-canvas-soft-2 p-3 rounded-sm border border-hairline space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink flex items-center gap-1.5">
          <MapPin size={14} className="text-mute" />
          {t.modalNewLocationLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-[11px] text-ink hover:bg-canvas-soft flex items-center gap-1"
          >
            <Navigation size={11} /> {t.modalNewUseMyLocation}
          </button>
          <button
            type="button"
            onClick={onToggleMapPicker}
            className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-[11px] text-ink hover:bg-canvas-soft"
          >
            {showMapPicker ? t.modalNewHideMapPin : t.modalNewPinOnMap}
          </button>
          {(pinLat !== null || pinLon !== null) && (
            <button
              type="button"
              onClick={() => {
                onPinChange(null, null);
                onGeoMessageChange("");
              }}
              className="px-2 py-1 text-[11px] text-mute hover:text-error"
            >
              {t.clearPin}
            </button>
          )}
        </div>
      </div>

      {mode === "ai" && (
        <input
          id="new-report-ai-location"
          name="aiLocation"
          aria-label={t.modalNewAiLocationPlaceholder}
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder={t.modalNewAiLocationPlaceholder}
          className="w-full bg-canvas border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
        />
      )}

      {showMapPicker && (
        <div className="space-y-2">
          <LocationPickerMap
            latitude={pinLat}
            longitude={pinLon}
            onChange={(lat, lon) => {
              onPinChange(lat, lon);
              onGeoMessageChange("");
            }}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              id="new-report-pin-lat"
              name="pinLatitude"
              aria-label="Pinned latitude"
              type="number"
              step="any"
              placeholder="Latitude"
              value={pinLat ?? ""}
              onChange={(e) =>
                onPinChange(e.target.value === "" ? null : Number(e.target.value), pinLon)
              }
              className="bg-canvas border border-hairline rounded-sm px-2 py-1 text-xs text-ink"
            />
            <input
              id="new-report-pin-lon"
              name="pinLongitude"
              aria-label="Pinned longitude"
              type="number"
              step="any"
              placeholder="Longitude"
              value={pinLon ?? ""}
              onChange={(e) =>
                onPinChange(pinLat, e.target.value === "" ? null : Number(e.target.value))
              }
              className="bg-canvas border border-hairline rounded-sm px-2 py-1 text-xs text-ink"
            />
          </div>
        </div>
      )}

      {pinLat !== null && pinLon !== null && (
        <p className="text-[11px] font-mono text-mute">
          Pinned: {pinLat.toFixed(4)}, {pinLon.toFixed(4)} (Unverified)
        </p>
      )}
      {geoMessage && <p className="text-[11px] text-body">{geoMessage}</p>}
    </div>
  );
}
