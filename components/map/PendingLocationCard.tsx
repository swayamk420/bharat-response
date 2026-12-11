"use client";

import React from "react";
import { MapPin, CheckCircle, XCircle, Search, Edit2 } from "lucide-react";
import type { Report } from "@/types/emergency";
import { useLanguage } from "@/context/LanguageContext";
import { translateLocationStatus, translatePriority } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import LocationPickerMap from "@/components/map/LocationPickerMap";
import { isValidCoordinatePair } from "@/lib/geocoding/nominatim";

export interface CoordDraft {
  lat: string;
  lon: string;
  msg?: string;
}

interface PendingLocationCardProps {
  report: Report;
  coordDraft: CoordDraft;
  isEditing: boolean;
  isConfirming: boolean;
  isLoadingSuggestion: boolean;
  onCoordChange: (next: CoordDraft) => void;
  onToggleEdit: () => void;
  onSuggest: () => void;
  onRequestConfirm: () => void;
  onConfirmSave: () => void;
  onCancelConfirm: () => void;
  onReject: () => void;
}

/**
 * Location verification queue card for reviewing, geocoding, pinning, and confirming coordinates.
 */
export function PendingLocationCard({
  report: rep,
  coordDraft: input,
  isEditing,
  isConfirming,
  isLoadingSuggestion,
  onCoordChange,
  onToggleEdit,
  onSuggest,
  onRequestConfirm,
  onConfirmSave,
  onCancelConfirm,
  onReject
}: PendingLocationCardProps) {
  const { t } = useLanguage();
  const parsedLat = input.lat !== "" ? Number(input.lat) : null;
  const parsedLon = input.lon !== "" ? Number(input.lon) : null;

  return (
    <div className="bg-canvas rounded-md border border-hairline p-4 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <MapPin size={16} className="text-warning shrink-0" />
          <span className="text-sm font-semibold text-ink">
            {rep.location || t.commonNotProvided}
          </span>
          <span
            className={cn(
              "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-sm",
              rep.priority === "critical" ? "bg-error/10 text-error" : "bg-canvas-soft-2 text-ink"
            )}
          >
            {rep.incidentType || t.commonUnclassified} · {translatePriority(t, rep.priority)}
          </span>
        </div>
        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-warning/10 text-warning shrink-0">
          {translateLocationStatus(t, rep.locationVerificationStatus)}
        </span>
      </div>

      <p className="text-xs text-body italic">&ldquo;{rep.originalMessage}&rdquo;</p>

      <div className="text-[11px] font-mono text-mute">
        {t.mapCoordinatesLabel}:{" "}
        {rep.latitude != null && rep.longitude != null
          ? `${rep.latitude.toFixed(4)}, ${rep.longitude.toFixed(4)}`
          : t.commonNotProvided}
      </div>

      {isEditing && (
        <div className="space-y-2 border-t border-hairline pt-2">
          <LocationPickerMap
            latitude={isValidCoordinatePair(parsedLat, parsedLon) ? parsedLat : null}
            longitude={isValidCoordinatePair(parsedLat, parsedLon) ? parsedLon : null}
            onChange={(lat, lon) =>
              onCoordChange({
                lat: String(lat),
                lon: String(lon),
                msg: "Pin moved. Click Confirm Location to review & save."
              })
            }
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              id={`map-lat-${rep.id}`}
              name={`latitude-${rep.id}`}
              aria-label={`Latitude for ${rep.id}`}
              type="number"
              step="any"
              placeholder="Latitude"
              value={input.lat}
              onChange={(e) => onCoordChange({ ...input, lat: e.target.value })}
              className="bg-canvas-soft-2 border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
            />
            <input
              id={`map-lon-${rep.id}`}
              name={`longitude-${rep.id}`}
              aria-label={`Longitude for ${rep.id}`}
              type="number"
              step="any"
              placeholder="Longitude"
              value={input.lon}
              onChange={(e) => onCoordChange({ ...input, lon: e.target.value })}
              className="bg-canvas-soft-2 border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
        </div>
      )}

      {input.msg && <p className="text-[11px] text-mute">{input.msg}</p>}

      {isConfirming ? (
        <div className="rounded-sm border border-warning/30 bg-warning/10 p-2.5 text-xs space-y-2">
          <p className="text-ink font-medium">
            {t.mapConfirmCoordsPrompt} {rep.id} ({Number(input.lat).toFixed(4)},{" "}
            {Number(input.lon).toFixed(4)})?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onConfirmSave}
              className="px-2.5 py-1 rounded-sm bg-success text-white font-medium hover:opacity-90"
            >
              {t.mapConfirmSave}
            </button>
            <button
              type="button"
              onClick={onCancelConfirm}
              className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-body hover:text-ink"
            >
              {t.commonCancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRequestConfirm}
            className="px-2.5 py-1.5 rounded-sm bg-success/10 text-success text-xs font-medium hover:bg-success/20 flex items-center gap-1"
          >
            <CheckCircle size={12} /> {t.commonConfirm}
          </button>
          <button
            type="button"
            onClick={onToggleEdit}
            className="px-2.5 py-1.5 rounded-sm bg-canvas-soft-2 border border-hairline text-xs text-ink hover:bg-canvas-soft flex items-center gap-1"
          >
            <Edit2 size={12} /> {isEditing ? t.mapCloseEditor : t.mapEditLocation}
          </button>
          {rep.location && (
            <button
              type="button"
              disabled={isLoadingSuggestion}
              onClick={onSuggest}
              className="px-2.5 py-1.5 rounded-sm bg-canvas-soft-2 border border-hairline text-xs text-ink hover:bg-canvas-soft flex items-center gap-1 disabled:opacity-50"
            >
              <Search size={12} />
              {isLoadingSuggestion ? t.mapSearching : t.mapSuggestCoords}
            </button>
          )}
          <button
            type="button"
            onClick={onReject}
            className="px-2.5 py-1.5 rounded-sm bg-error/10 text-error text-xs font-medium hover:bg-error/20 flex items-center gap-1"
          >
            <XCircle size={12} /> {t.commonReject}
          </button>
        </div>
      )}
    </div>
  );
}
