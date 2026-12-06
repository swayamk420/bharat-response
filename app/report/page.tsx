"use client";

import React, { useRef, useState } from "react";
import { CitizenShell } from "@/components/citizen-shell";
import LocationPickerMap from "@/components/map/LocationPickerMap";
import { VoiceDictationButton } from "@/components/VoiceDictationButton";
import { useLanguage } from "@/context/LanguageContext";
import { requestBrowserLocation } from "@/lib/geolocation";
import { appendTranscriptSafely } from "@/lib/voice/speechRecognition";
import { MapPin, Navigation, CheckCircle2, AlertCircle, Plus, X, Loader2 } from "lucide-react";

function parseOptionalInt(val: string): { value: number | null; error?: string } {
  const trimmed = val.trim();
  if (!trimmed) return { value: null };
  if (!/^\d+$/.test(trimmed)) return { value: null, error: "Must be a non-negative integer" };
  return { value: parseInt(trimmed, 10) };
}

export default function CitizenReportPage() {
  const { t } = useLanguage();
  const idempotencyRef = useRef<string>("");
  const [message, setMessage] = useState("");
  const [incidentType, setIncidentType] = useState("");
  const [locationText, setLocationText] = useState("");
  const [pinLat, setPinLat] = useState<number | null>(null);
  const [pinLon, setPinLon] = useState<number | null>(null);
  const [affectedStr, setAffectedStr] = useState("");
  const [injuredStr, setInjuredStr] = useState("");
  const [trappedStr, setTrappedStr] = useState("");
  const [resourceInput, setResourceInput] = useState("");
  const [resources, setResources] = useState<string[]>([]);
  const [geoStatus, setGeoStatus] = useState<{
    type: "idle" | "loading" | "success" | "error";
    text: string;
    canRetry?: boolean;
  }>({ type: "idle", text: "" });
  const [isLocating, setIsLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<{
    id: string;
    language: string;
    priority: string;
    hasCoords: boolean;
  } | null>(null);

  const handleAddResource = () => {
    const trimmed = resourceInput.trim();
    if (trimmed && !resources.includes(trimmed)) {
      setResources((prev) => [...prev, trimmed]);
      setResourceInput("");
    }
  };

  const handleUseDeviceLocation = async () => {
    if (isLocating) return;
    setIsLocating(true);
    setGeoStatus({ type: "loading", text: "Getting your location..." });

    const outcome = await requestBrowserLocation();
    if (outcome.ok) {
      setPinLat(outcome.latitude);
      setPinLon(outcome.longitude);
      setGeoStatus({ type: "success", text: outcome.message });
    } else {
      setGeoStatus({
        type: "error",
        text: outcome.message,
        canRetry: outcome.canRetry
      });
    }
    setIsLocating(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg("");

    if (!message.trim()) {
      setErrorMsg(t.validationMessageRequired);
      return;
    }

    if (!locationText.trim()) {
      setErrorMsg(t.validationLocationRequired);
      return;
    }

    const aff = parseOptionalInt(affectedStr);
    const inj = parseOptionalInt(injuredStr);
    const trap = parseOptionalInt(trappedStr);
    if (aff.error || inj.error || trap.error) {
      setErrorMsg(t.validationCountsInvalid);
      return;
    }

    if (!idempotencyRef.current) {
      idempotencyRef.current = `REP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/public/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: idempotencyRef.current,
          message: message.trim(),
          incidentType: incidentType.trim() || null,
          locationName: locationText.trim(),
          latitude: pinLat,
          longitude: pinLon,
          affectedPeople: aff.value,
          injuredPeople: inj.value,
          trappedPeople: trap.value,
          requiredResources: resources
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Submission failed (${response.status})`);
      }

      setSubmittedRef({
        id: data.referenceId || idempotencyRef.current,
        language: data.detectedLanguage || "Unknown",
        priority: data.priority || "low",
        hasCoords: Boolean(data.hasCoordinates)
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.submissionFailed
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    idempotencyRef.current = "";
    setMessage("");
    setIncidentType("");
    setLocationText("");
    setPinLat(null);
    setPinLon(null);
    setAffectedStr("");
    setInjuredStr("");
    setTrappedStr("");
    setResources([]);
    setGeoStatus({ type: "idle", text: "" });
    setIsLocating(false);
    setErrorMsg("");
    setSubmittedRef(null);
  };

  return (
    <CitizenShell>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <p className="text-xs font-mono uppercase tracking-widest text-mute mb-1">
            {t.citizenPortalSubtitle}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink">
            {t.reportTitle}
          </h1>
          <p className="text-sm text-body mt-1">
            {t.reportSubtitle}
          </p>
        </div>

        {submittedRef ? (
          <div className="bg-canvas rounded-md border border-hairline p-6 shadow-sm space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="text-success shrink-0 mt-0.5" size={22} />
              <div>
                <h2 className="text-lg font-semibold text-ink">{t.submittedTitle}</h2>
                <p className="text-sm text-body mt-1">
                  {t.submittedSubtitle}
                  {submittedRef.hasCoords ? t.submittedCoordsNotice : ""}
                </p>
              </div>
            </div>

            <div className="bg-canvas-soft-2 border border-hairline rounded-sm p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-mute block">{t.referenceIdLabel}</span>
                <span className="font-mono font-semibold text-ink break-all">{submittedRef.id}</span>
              </div>
              <div>
                <span className="text-mute block">{t.detectedLanguageLabel}</span>
                <span className="font-medium text-ink">{submittedRef.language}</span>
              </div>
              <div>
                <span className="text-mute block">{t.initialPriorityLabel}</span>
                <span className="font-semibold uppercase text-ink">{submittedRef.priority}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleResetForm}
                className="bg-foreground text-background text-sm font-medium px-4 py-2 rounded-sm hover:opacity-90"
              >
                {t.submitAnother}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-canvas rounded-md border border-hairline p-5 sm:p-6 shadow-sm space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-sm bg-error/10 border border-error/20 text-xs text-error flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="report-message"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
              >
                {t.messageLabel}
              </label>
              <textarea
                id="report-message"
                name="message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                rows={4}
                maxLength={2000}
                placeholder={t.messagePlaceholder}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-3 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
              <VoiceDictationButton
                disabled={isSubmitting}
                onTranscript={(spoken) =>
                  setMessage((prev) => appendTranscriptSafely(prev, spoken))
                }
                onClear={() => setMessage("")}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="report-incident-type"
                  className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
                >
                  {t.incidentTypeLabel}
                </label>
                <input
                  id="report-incident-type"
                  name="incidentType"
                  type="text"
                  value={incidentType}
                  onChange={(e) => setIncidentType(e.target.value)}
                  placeholder={t.incidentTypePlaceholder}
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="report-location-text"
                  className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
                >
                  {t.locationLabel}
                </label>
                <input
                  id="report-location-text"
                  name="locationName"
                  type="text"
                  required
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder={t.locationPlaceholder}
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
              </div>
            </div>

            {/* Map Pin Section */}
            <div className="bg-canvas-soft-2 border border-hairline rounded-sm p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold text-ink uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin size={14} className="text-mute" /> {t.pinLocationLabel}
                  </h2>
                  <p className="text-[11px] text-mute mt-0.5">
                    {t.pinLocationHelper}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={handleUseDeviceLocation}
                    className="px-3 py-1.5 rounded-sm bg-canvas border border-hairline text-xs font-medium text-ink hover:bg-canvas-soft flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isLocating ? <Loader2 size={12} className="animate-spin" /> : <Navigation size={12} />}
                    {isLocating ? t.locating : t.useDeviceLocation}
                  </button>
                  {pinLat !== null && pinLon !== null && (
                    <button
                      type="button"
                      onClick={() => { setPinLat(null); setPinLon(null); setGeoStatus({ type: "idle", text: "" }); }}
                      className="px-2.5 py-1.5 rounded-sm text-xs text-mute hover:text-error"
                    >
                      {t.clearPin}
                    </button>
                  )}
                </div>
              </div>

              <LocationPickerMap
                latitude={pinLat}
                longitude={pinLon}
                onChange={(lat, lon) => {
                  setPinLat(lat);
                  setPinLon(lon);
                  setGeoStatus({ type: "success", text: t.pinUpdated });
                }}
              />

              <div className="grid grid-cols-2 gap-3">
                <input
                  id="report-latitude"
                  name="latitude"
                  aria-label={t.latitudePlaceholder}
                  type="number"
                  step="any"
                  placeholder={t.latitudePlaceholder}
                  value={pinLat ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "") return setPinLat(null);
                    const n = Number(v);
                    if (!Number.isNaN(n)) setPinLat(n);
                  }}
                  className="bg-canvas border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
                />
                <input
                  id="report-longitude"
                  name="longitude"
                  aria-label={t.longitudePlaceholder}
                  type="number"
                  step="any"
                  placeholder={t.longitudePlaceholder}
                  value={pinLon ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "") return setPinLon(null);
                    const n = Number(v);
                    if (!Number.isNaN(n)) setPinLon(n);
                  }}
                  className="bg-canvas border border-hairline rounded-sm px-2.5 py-1.5 text-xs text-ink"
                />
              </div>

              {geoStatus.text && (
                <div
                  role="status"
                  className={
                    geoStatus.type === "error"
                      ? "text-[11px] text-error bg-error/10 border border-error/20 rounded-sm p-2 flex items-center justify-between gap-2"
                      : geoStatus.type === "success"
                      ? "text-[11px] text-success bg-success/10 border border-success/20 rounded-sm p-2"
                      : "text-[11px] text-body bg-canvas border border-hairline rounded-sm p-2"
                  }
                >
                  <span>{geoStatus.text}</span>
                  {geoStatus.type === "error" && geoStatus.canRetry && (
                    <button
                      type="button"
                      onClick={handleUseDeviceLocation}
                      className="px-2 py-0.5 rounded-sm bg-canvas border border-hairline text-ink font-medium shrink-0"
                    >
                      {t.retryBtn}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* People Counts */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="report-affected"
                  className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
                >
                  {t.affectedLabel}
                </label>
                <input
                  id="report-affected"
                  name="affectedPeople"
                  type="number"
                  min="0"
                  step="1"
                  value={affectedStr}
                  onChange={(e) => setAffectedStr(e.target.value)}
                  placeholder={t.unknownIfBlank}
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="report-injured"
                  className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
                >
                  {t.injuredLabel}
                </label>
                <input
                  id="report-injured"
                  name="injuredPeople"
                  type="number"
                  min="0"
                  step="1"
                  value={injuredStr}
                  onChange={(e) => setInjuredStr(e.target.value)}
                  placeholder={t.unknownIfBlank}
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="report-trapped"
                  className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
                >
                  {t.trappedLabel}
                </label>
                <input
                  id="report-trapped"
                  name="trappedPeople"
                  type="number"
                  min="0"
                  step="1"
                  value={trappedStr}
                  onChange={(e) => setTrappedStr(e.target.value)}
                  placeholder={t.unknownIfBlank}
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink"
                />
              </div>
            </div>

            {/* Resources Needed */}
            <div>
              <label
                htmlFor="report-resource-input"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1.5"
              >
                {t.resourcesLabel}
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  id="report-resource-input"
                  name="resourceInput"
                  type="text"
                  value={resourceInput}
                  onChange={(e) => setResourceInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddResource();
                    }
                  }}
                  placeholder={t.resourcesPlaceholder}
                  className="flex-1 bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink"
                />
                <button
                  type="button"
                  onClick={handleAddResource}
                  className="px-3 rounded-sm bg-canvas-soft-2 border border-hairline text-ink hover:bg-canvas"
                  aria-label={t.addBtn}
                >
                  <Plus size={16} />
                </button>
              </div>
              {resources.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {resources.map((res) => (
                    <span key={res} className="text-xs bg-canvas-soft-2 text-ink border border-hairline px-2 py-1 rounded-sm flex items-center gap-1">
                      {res}
                      <button type="button" onClick={() => setResources((prev) => prev.filter((r) => r !== res))}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-hairline">
              <p className="text-[11px] text-mute">
                {t.unverifiedLocationsNotice}
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-foreground text-background text-sm font-medium px-5 py-2.5 rounded-sm hover:opacity-90 disabled:opacity-50 shrink-0"
              >
                {isSubmitting ? t.submitting : t.submitReport}
              </button>
            </div>
          </form>
        )}
      </div>
    </CitizenShell>
  );
}
