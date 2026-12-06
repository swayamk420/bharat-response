"use client";

import React, { useState, useMemo } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translateLocationStatus, translatePriority } from "@/lib/i18n/translations";
import { AppShell } from "@/components/app-shell";
import { MapPin, CheckCircle, XCircle, Search, Edit2 } from "lucide-react";
import { cn } from "@/lib/utils";
import DisasterMap from "@/components/map/DisasterMap";
import LocationPickerMap from "@/components/map/LocationPickerMap";
import { filterVerifiedMapPoints, VerifiedMapPoint } from "@/components/map/mapHelpers";
import { isValidCoordinatePair } from "@/lib/geocoding/nominatim";

export default function MapPage() {
  const { reports, verifyIncidentLocation } = useEmergency();
  const { t } = useLanguage();
  const [coordsById, setCoordsById] = useState<Record<string, { lat: string; lon: string; msg?: string }>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingConfirmId, setPendingConfirmId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Only pending/unverified locations appear in the Location Verification Queue
  const pendingLocationReports = useMemo(
    () =>
      reports.filter(
        (r) =>
          r.status !== "rejected" &&
          !r.mergedIntoId &&
          r.locationVerificationStatus !== "verified" &&
          r.locationVerificationStatus !== "rejected"
      ),
    [reports]
  );

  const verifiedPoints: VerifiedMapPoint[] = useMemo(() => {
    return filterVerifiedMapPoints(reports).map((r) => ({
      id: r.id,
      title: r.incidentType || "Incident",
      locationName: r.location || "Verified location",
      priority: r.priority,
      status: r.status,
      affectedCount: (r.affectedPeople || 0) + (r.trappedPeople || 0),
      latitude: r.latitude as number,
      longitude: r.longitude as number
    }));
  }, [reports]);

  const handleSuggest = async (reportId: string, locationName: string) => {
    setLoadingId(reportId);
    try {
      const res = await fetch(`/api/incidents/${reportId}/location`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationName, persist: false })
      });
      const data = await res.json();
      if (data.suggestion) {
        setCoordsById((prev) => ({
          ...prev,
          [reportId]: {
            lat: String(data.suggestion.suggestedLatitude),
            lon: String(data.suggestion.suggestedLongitude),
            msg: `Suggested (${data.suggestion.provider}): ${data.suggestion.displayName}`
          }
        }));
      } else {
        setCoordsById((prev) => ({
          ...prev,
          [reportId]: {
            lat: prev[reportId]?.lat || "",
            lon: prev[reportId]?.lon || "",
            msg: data.message || "No suggestion found. Enter coordinates or place a pin manually."
          }
        }));
      }
    } catch {
      setCoordsById((prev) => ({
        ...prev,
        [reportId]: {
          lat: prev[reportId]?.lat || "",
          lon: prev[reportId]?.lon || "",
          msg: "Geocoding unavailable. Enter coordinates or place a pin manually."
        }
      }));
    } finally {
      setLoadingId(null);
    }
  };

  const handleRequestConfirm = (reportId: string, fallbackLat?: number | null, fallbackLon?: number | null) => {
    const entry = coordsById[reportId];
    const lat = entry?.lat !== undefined && entry.lat !== "" ? Number(entry.lat) : fallbackLat;
    const lon = entry?.lon !== undefined && entry.lon !== "" ? Number(entry.lon) : fallbackLon;
    if (!isValidCoordinatePair(lat, lon)) {
      setCoordsById((prev) => ({
        ...prev,
        [reportId]: {
          ...prev[reportId],
          lat: entry?.lat || (fallbackLat != null ? String(fallbackLat) : ""),
          lon: entry?.lon || (fallbackLon != null ? String(fallbackLon) : ""),
          msg: "Valid latitude (-90..90) and longitude (-180..180) are required before confirming."
        }
      }));
      setEditingId(reportId);
      return;
    }
    setCoordsById((prev) => ({
      ...prev,
      [reportId]: { ...prev[reportId], lat: String(lat), lon: String(lon) }
    }));
    setPendingConfirmId(reportId);
  };

  const handleConfirmSave = (reportId: string) => {
    const entry = coordsById[reportId];
    const lat = Number(entry?.lat);
    const lon = Number(entry?.lon);
    if (!isValidCoordinatePair(lat, lon)) return;
    verifyIncidentLocation(reportId, "verified", lat, lon, `Operator verified coordinates (${lat}, ${lon})`);
    setPendingConfirmId(null);
    setEditingId(null);
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{t.mapTitle}</h1>
          <p className="text-sm text-body">
            {t.mapSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-ink font-mono">
            {t.mapVerifiedMarkers}: {verifiedPoints.length}
          </span>
          <span className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-mute font-mono">
            {t.mapPendingReview}: {pendingLocationReports.length}
          </span>
        </div>
      </div>

      <div className="mb-6">
        <DisasterMap points={verifiedPoints} />
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-mute">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-error inline-block" /> {t.priorityCritical}</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-warning inline-block" /> {t.priorityHigh}</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-success inline-block" /> {t.priorityMedium}</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-mute inline-block" /> {t.priorityLow}</span>
        </div>
      </div>

      <div className="mb-3">
        <h2 className="text-lg font-semibold text-ink">{t.mapQueueTitle}</h2>
        <p className="text-xs text-body">
          {t.mapQueueSubtitle}
        </p>
      </div>

      {pendingLocationReports.length === 0 ? (
        <div className="bg-canvas rounded-md border border-hairline p-6 text-center text-sm text-body mb-6">
          {t.mapQueueEmpty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {pendingLocationReports.map((rep) => {
            const input = coordsById[rep.id] || {
              lat: rep.latitude != null ? String(rep.latitude) : "",
              lon: rep.longitude != null ? String(rep.longitude) : ""
            };
            const parsedLat = input.lat !== "" ? Number(input.lat) : null;
            const parsedLon = input.lon !== "" ? Number(input.lon) : null;

            return (
              <div key={rep.id} className="bg-canvas rounded-md border border-hairline p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <MapPin size={16} className="text-warning shrink-0" />
                    <span className="text-sm font-semibold text-ink">
                      {rep.location || t.commonNotProvided}
                    </span>
                    <span className={cn(
                      "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-sm",
                      rep.priority === "critical" ? "bg-error/10 text-error" : "bg-canvas-soft-2 text-ink"
                    )}>
                      {rep.incidentType || t.commonUnclassified} · {translatePriority(t, rep.priority)}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-warning/10 text-warning shrink-0">
                    {translateLocationStatus(t, rep.locationVerificationStatus)}
                  </span>
                </div>

                <p className="text-xs text-body italic">&ldquo;{rep.originalMessage}&rdquo;</p>

                <div className="text-[11px] font-mono text-mute">
                  {t.mapCoordinatesLabel}: {rep.latitude != null && rep.longitude != null ? `${rep.latitude.toFixed(4)}, ${rep.longitude.toFixed(4)}` : t.commonNotProvided}
                </div>

                {editingId === rep.id && (
                  <div className="space-y-2 border-t border-hairline pt-2">
                    <LocationPickerMap
                      latitude={isValidCoordinatePair(parsedLat, parsedLon) ? parsedLat : null}
                      longitude={isValidCoordinatePair(parsedLat, parsedLon) ? parsedLon : null}
                      onChange={(lat, lon) =>
                        setCoordsById((prev) => ({
                          ...prev,
                          [rep.id]: { ...prev[rep.id], lat: String(lat), lon: String(lon), msg: "Pin moved. Click Confirm Location to review & save." }
                        }))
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
                        onChange={(e) =>
                          setCoordsById((prev) => ({
                            ...prev,
                            [rep.id]: { ...input, lat: e.target.value }
                          }))
                        }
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
                        onChange={(e) =>
                          setCoordsById((prev) => ({
                            ...prev,
                            [rep.id]: { ...input, lon: e.target.value }
                          }))
                        }
                        className="bg-canvas-soft-2 border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
                      />
                    </div>
                  </div>
                )}

                {input.msg && <p className="text-[11px] text-mute">{input.msg}</p>}

                {pendingConfirmId === rep.id ? (
                  <div className="rounded-sm border border-warning/30 bg-warning/10 p-2.5 text-xs space-y-2">
                    <p className="text-ink font-medium">
                      {t.mapConfirmCoordsPrompt} {rep.id} ({Number(input.lat).toFixed(4)}, {Number(input.lon).toFixed(4)})?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleConfirmSave(rep.id)}
                        className="px-2.5 py-1 rounded-sm bg-success text-white font-medium hover:opacity-90"
                      >
                        {t.mapConfirmSave}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirmId(null)}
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
                      onClick={() => handleRequestConfirm(rep.id, rep.latitude, rep.longitude)}
                      className="px-2.5 py-1.5 rounded-sm bg-success/10 text-success text-xs font-medium hover:bg-success/20 flex items-center gap-1"
                    >
                      <CheckCircle size={12} /> {t.commonConfirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(editingId === rep.id ? null : rep.id)}
                      className="px-2.5 py-1.5 rounded-sm bg-canvas-soft-2 border border-hairline text-xs text-ink hover:bg-canvas-soft flex items-center gap-1"
                    >
                      <Edit2 size={12} /> {editingId === rep.id ? t.mapCloseEditor : t.mapEditLocation}
                    </button>
                    {rep.location && (
                      <button
                        type="button"
                        disabled={loadingId === rep.id}
                        onClick={() => {
                          setEditingId(rep.id);
                          void handleSuggest(rep.id, rep.location!);
                        }}
                        className="px-2.5 py-1.5 rounded-sm bg-canvas-soft-2 border border-hairline text-xs text-ink hover:bg-canvas-soft flex items-center gap-1 disabled:opacity-50"
                      >
                        <Search size={12} />
                        {loadingId === rep.id ? t.mapSearching : t.mapSuggestCoords}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => verifyIncidentLocation(rep.id, "rejected", null, null, "Operator rejected location")}
                      className="px-2.5 py-1.5 rounded-sm bg-error/10 text-error text-xs font-medium hover:bg-error/20 flex items-center gap-1"
                    >
                      <XCircle size={12} /> {t.commonReject}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {verifiedPoints.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">{t.mapVerifiedLocationsTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {verifiedPoints.map((pt) => (
              <div key={pt.id} className="bg-canvas rounded-md border border-hairline p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <MapPin size={14} className="text-success" /> {pt.locationName}
                  </span>
                  <span className="text-[10px] font-mono text-success bg-success/10 px-1.5 py-0.5 rounded">{t.mapVerifiedBadge}</span>
                </div>
                <p className="text-xs text-body">{pt.title} · {translatePriority(t, pt.priority)} · {pt.affectedCount} {t.commonAffected}</p>
                <p className="text-[11px] font-mono text-mute">{pt.latitude.toFixed(4)}, {pt.longitude.toFixed(4)}</p>
                <button
                  type="button"
                  onClick={() => verifyIncidentLocation(pt.id, "rejected", null, null, "Operator removed verified location")}
                  className="text-xs text-error hover:underline"
                >
                  {t.mapRemoveLocation}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
