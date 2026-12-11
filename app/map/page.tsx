"use client";

import React, { useState, useMemo } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translatePriority } from "@/lib/i18n/translations";
import { AppShell } from "@/components/app-shell";
import { MapPin } from "lucide-react";
import DisasterMap from "@/components/map/DisasterMap";
import { filterVerifiedMapPoints, VerifiedMapPoint } from "@/components/map/mapHelpers";
import { PendingLocationCard, type CoordDraft } from "@/components/map/PendingLocationCard";
import { isValidCoordinatePair } from "@/lib/geocoding/nominatim";

export default function MapPage() {
  const { reports, verifyIncidentLocation } = useEmergency();
  const { t } = useLanguage();
  const [coordsById, setCoordsById] = useState<Record<string, CoordDraft>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingConfirmId, setPendingConfirmId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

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

  const handleRequestConfirm = (
    reportId: string,
    fallbackLat?: number | null,
    fallbackLon?: number | null
  ) => {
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
    verifyIncidentLocation(
      reportId,
      "verified",
      lat,
      lon,
      `Operator verified coordinates (${lat}, ${lon})`
    );
    setPendingConfirmId(null);
    setEditingId(null);
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{t.mapTitle}</h1>
          <p className="text-sm text-body">{t.mapSubtitle}</p>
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
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-error inline-block" /> {t.priorityCritical}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-warning inline-block" /> {t.priorityHigh}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-success inline-block" /> {t.priorityMedium}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-mute inline-block" /> {t.priorityLow}
          </span>
        </div>
      </div>

      <div className="mb-3">
        <h2 className="text-lg font-semibold text-ink">{t.mapQueueTitle}</h2>
        <p className="text-xs text-body">{t.mapQueueSubtitle}</p>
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
            return (
              <PendingLocationCard
                key={rep.id}
                report={rep}
                coordDraft={input}
                isEditing={editingId === rep.id}
                isConfirming={pendingConfirmId === rep.id}
                isLoadingSuggestion={loadingId === rep.id}
                onCoordChange={(next) =>
                  setCoordsById((prev) => ({ ...prev, [rep.id]: next }))
                }
                onToggleEdit={() => setEditingId(editingId === rep.id ? null : rep.id)}
                onSuggest={() => {
                  setEditingId(rep.id);
                  void handleSuggest(rep.id, rep.location!);
                }}
                onRequestConfirm={() =>
                  handleRequestConfirm(rep.id, rep.latitude, rep.longitude)
                }
                onConfirmSave={() => handleConfirmSave(rep.id)}
                onCancelConfirm={() => setPendingConfirmId(null)}
                onReject={() =>
                  verifyIncidentLocation(
                    rep.id,
                    "rejected",
                    null,
                    null,
                    "Operator rejected location"
                  )
                }
              />
            );
          })}
        </div>
      )}

      {verifiedPoints.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">
            {t.mapVerifiedLocationsTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {verifiedPoints.map((pt) => (
              <div
                key={pt.id}
                className="bg-canvas rounded-md border border-hairline p-4 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <MapPin size={14} className="text-success" /> {pt.locationName}
                  </span>
                  <span className="text-[10px] font-mono text-success bg-success/10 px-1.5 py-0.5 rounded">
                    {t.mapVerifiedBadge}
                  </span>
                </div>
                <p className="text-xs text-body">
                  {pt.title} · {translatePriority(t, pt.priority)} · {pt.affectedCount}{" "}
                  {t.commonAffected}
                </p>
                <p className="text-[11px] font-mono text-mute">
                  {pt.latitude.toFixed(4)}, {pt.longitude.toFixed(4)}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    verifyIncidentLocation(
                      pt.id,
                      "rejected",
                      null,
                      null,
                      "Operator removed verified location"
                    )
                  }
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
