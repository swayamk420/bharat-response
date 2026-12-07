"use client";

import React, { useState } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { Report, Language } from "@/types/emergency";
import { X, Plus, Sparkles, Layers, FileEdit, MapPin, Navigation } from "lucide-react";
import { detectLanguage } from "@/lib/languageDetector";
import { cn } from "@/lib/utils";
import LocationPickerMap from "../map/LocationPickerMap";
import { AccessibleDialog } from "../ui/AccessibleDialog";

interface NewReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NewReportModal({ isOpen, onClose }: NewReportModalProps) {
  const { addReport, submitReportWithAI, submitBulkReportsWithAI } = useEmergency();
  const { t } = useLanguage();
  const [mode, setMode] = useState<"ai" | "bulk" | "manual">("ai");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkResults, setBulkResults] = useState<Report[] | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [message, setMessage] = useState("");
  const [pinLat, setPinLat] = useState<number | null>(null);
  const [pinLon, setPinLon] = useState<number | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");
  const [selectedLanguageOption, setSelectedLanguageOption] = useState<string>("Auto Detect");
  const [incidentType, setIncidentType] = useState("");
  const [location, setLocation] = useState("");
  const [affectedPeople, setAffectedPeople] = useState("");
  const [trappedPeople, setTrappedPeople] = useState("");
  const [affectedError, setAffectedError] = useState("");
  const [trappedError, setTrappedError] = useState("");
  const [priority, setPriority] = useState("medium");
  const [resourceInput, setResourceInput] = useState("");
  const [resources, setResources] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleAddResource = () => {
    if (resourceInput.trim() && !resources.includes(resourceInput.trim())) {
      setResources([...resources, resourceInput.trim()]);
      setResourceInput("");
    }
  };

  const detectedResult = selectedLanguageOption === "Auto Detect" ? detectLanguage(message) : selectedLanguageOption as Language;

  const validateNumber = (val: string): { value: number | null; error: string } => {
    if (val === "") return { value: null, error: "" };
    if (!/^-?\d+$/.test(val)) return { value: null, error: "Must be an integer" };
    const num = parseInt(val, 10);
    if (num < 0) return { value: null, error: "Cannot be negative" };
    if (!Number.isInteger(num)) return { value: null, error: "Must be an integer" };
    return { value: num, error: "" };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");

    if (mode === "ai") {
      if (!message.trim()) return;
      setIsSubmitting(true);
      try {
        await submitReportWithAI(message.trim(), {
          locationName: location.trim() || null,
          latitude: pinLat,
          longitude: pinLon
        });
        onClose();
        setMessage("");
        setLocation("");
        setPinLat(null);
        setPinLon(null);
        setShowMapPicker(false);
        setGeoMessage("");
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Failed to submit report.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "bulk") {
      const lines = bulkText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        setSubmitError("Please enter at least one citizen report (one per line).");
        return;
      }
      if (lines.length > 25) {
        setSubmitError(`Maximum 25 reports per bulk batch (received ${lines.length}).`);
        return;
      }
      setIsSubmitting(true);
      try {
        const results = await submitBulkReportsWithAI(lines);
        setBulkResults(results);
        setBulkText("");
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Failed to process bulk reports.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!message.trim()) return;

    const affected = validateNumber(affectedPeople);
    const trapped = validateNumber(trappedPeople);
    if (affected.error) { setAffectedError(affected.error); return; }
    if (trapped.error) { setTrappedError(trapped.error); return; }

    const finalLanguage: Language = selectedLanguageOption === "Auto Detect"
      ? detectLanguage(message)
      : (selectedLanguageOption as Language);

    const newReport: Omit<Report, "id" | "createdAt" | "auditTrail"> = {
      originalMessage: message,
      detectedLanguage: finalLanguage,
      incidentType: incidentType || null,
      location: location || null,
      affectedPeople: affected.value,
      injuredPeople: null,
      trappedPeople: trapped.value,
      requiredResources: resources,
      priority: priority as Report["priority"],
      status: "awaiting_verification",
      confidenceScore: 0.0,
      latitude: pinLat,
      longitude: pinLon,
      locationVerificationStatus: "unverified",
      isSimulated: false
    };

    addReport(newReport);
    onClose();
    setMessage("");
    setIncidentType("");
    setLocation("");
    setPinLat(null);
    setPinLon(null);
    setShowMapPicker(false);
    setGeoMessage("");
    setAffectedPeople("");
    setTrappedPeople("");
    setAffectedError("");
    setTrappedError("");
    setResources([]);
    setSelectedLanguageOption("Auto Detect");
  };

  const handleClose = () => {
    setBulkResults(null);
    setSubmitError("");
    setIsSubmitting(false);
    onClose();
  };

  return (
    <AccessibleDialog
      isOpen={isOpen}
      onClose={handleClose}
      labelledBy="new-report-modal-title"
      panelClassName="bg-canvas w-full max-w-2xl rounded-md border border-hairline shadow-xl flex flex-col max-h-[90vh] overflow-hidden focus:outline-none"
    >
      <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
        <h2 id="new-report-modal-title" className="text-lg font-semibold text-ink">{t.modalNewTitle}</h2>
        <button type="button" onClick={handleClose} aria-label={t.commonClose} className="text-mute hover:text-ink transition-colors">
          <X size={20} />
        </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex gap-2 border-b border-hairline pb-3">
            <button
              type="button"
              onClick={() => { setMode("ai"); setBulkResults(null); setSubmitError(""); }}
              className={cn(
                "px-3 py-1.5 rounded-sm text-xs font-medium flex items-center gap-1.5 transition-colors",
                mode === "ai" ? "bg-foreground text-background" : "bg-canvas-soft-2 text-body hover:text-ink"
              )}
            >
              <Sparkles size={14} /> {t.modalNewTabAi}
            </button>
            <button
              type="button"
              onClick={() => { setMode("bulk"); setBulkResults(null); setSubmitError(""); }}
              className={cn(
                "px-3 py-1.5 rounded-sm text-xs font-medium flex items-center gap-1.5 transition-colors",
                mode === "bulk" ? "bg-foreground text-background" : "bg-canvas-soft-2 text-body hover:text-ink"
              )}
            >
              <Layers size={14} /> {t.modalNewTabBulk}
            </button>
            <button
              type="button"
              onClick={() => { setMode("manual"); setBulkResults(null); setSubmitError(""); }}
              className={cn(
                "px-3 py-1.5 rounded-sm text-xs font-medium flex items-center gap-1.5 transition-colors",
                mode === "manual" ? "bg-foreground text-background" : "bg-canvas-soft-2 text-body hover:text-ink"
              )}
            >
              <FileEdit size={14} /> {t.modalNewTabManual}
            </button>
          </div>

          {submitError && (
            <div className="p-3 rounded-sm bg-error/10 border border-error/20 text-xs text-error">
              {submitError}
            </div>
          )}

          {mode === "bulk" ? (
            <div className="space-y-3">
              <div>
                <label htmlFor="new-report-bulk-text" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">
                  {t.modalNewBulkLabel}
                </label>
                <textarea
                  id="new-report-bulk-text"
                  name="bulkText"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  required
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-3 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                  rows={6}
                  placeholder={"Patna mein baadh aa gayi hai, 5 log ghar mein fase hain\nBuilding collapsed in Kolkata Salt Lake, 2 injured"}
                />
              </div>
              {isSubmitting && (
                <p className="text-xs font-mono text-link">
                  Processing {bulkText.split("\n").map((l) => l.trim()).filter(Boolean).length} report(s) independently...
                </p>
              )}
              {bulkResults && (
                <div className="space-y-2 border-t border-hairline pt-3">
                  <p className="text-xs font-medium text-ink">
                    Processed {bulkResults.length} report(s) ({bulkResults.filter((r) => r.processingStatus === "completed").length} completed, {bulkResults.filter((r) => r.processingStatus !== "completed").length} failed/fallback):
                  </p>
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                    {bulkResults.map((r) => (
                      <li key={r.id} className="text-xs p-2.5 rounded-sm bg-canvas-soft-2 border border-hairline space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-ink">{r.originalMessage}</span>
                          <span className={cn(
                            "px-2 py-0.5 rounded font-mono text-[10px] shrink-0",
                            r.processingStatus === "completed" ? "bg-success/10 text-success" : "bg-error/10 text-error"
                          )}>
                            {r.processingStatus} · {r.priority}
                          </span>
                        </div>
                        <div className="text-[11px] text-mute flex flex-wrap gap-3">
                          <span>Lang: {r.detectedLanguage}</span>
                          <span>Type: {r.incidentType || "Unknown"}</span>
                          <span>Location: {r.location || "Location unknown"}</span>
                          {r.processingError && <span className="text-error">Error: {r.processingError}</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="new-report-message" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">{t.modalNewOriginalMessageLabel}</label>
                <textarea
                  id="new-report-message"
                  name="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-3 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                  rows={3}
                  placeholder={t.modalNewOriginalMessagePlaceholder}
                />
                {mode === "ai" && (
                  <p className="text-[11px] text-mute mt-1">
                    {t.modalNewAiHint}
                  </p>
                )}
              </div>

              {/* Optional Citizen Location & Interactive Map Pin Picker */}
              <div className="bg-canvas-soft-2 p-3 rounded-sm border border-hairline space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink flex items-center gap-1.5">
                    <MapPin size={14} className="text-mute" />
                    {t.modalNewLocationLabel}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator === "undefined" || !navigator.geolocation) {
                          setGeoMessage("Device geolocation is not supported in this browser.");
                          return;
                        }
                        setGeoMessage("Requesting explicit browser location permission...");
                        navigator.geolocation.getCurrentPosition(
                          (pos) => {
                            setPinLat(Number(pos.coords.latitude.toFixed(6)));
                            setPinLon(Number(pos.coords.longitude.toFixed(6)));
                            setShowMapPicker(true);
                            setGeoMessage("Device coordinates captured (you can adjust the pin manually).");
                          },
                          () => {
                            setGeoMessage("Location permission denied or unavailable. You can still submit without coordinates or click on the map.");
                          },
                          { timeout: 8000 }
                        );
                      }}
                      className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-[11px] text-ink hover:bg-canvas-soft flex items-center gap-1"
                    >
                      <Navigation size={11} /> {t.modalNewUseMyLocation}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMapPicker((s) => !s)}
                      className="px-2.5 py-1 rounded-sm bg-canvas border border-hairline text-[11px] text-ink hover:bg-canvas-soft"
                    >
                      {showMapPicker ? t.modalNewHideMapPin : t.modalNewPinOnMap}
                    </button>
                    {(pinLat !== null || pinLon !== null) && (
                      <button
                        type="button"
                        onClick={() => { setPinLat(null); setPinLon(null); setGeoMessage(""); }}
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
                    onChange={(e) => setLocation(e.target.value)}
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
                        setPinLat(lat);
                        setPinLon(lon);
                        setGeoMessage("");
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
                        onChange={(e) => setPinLat(e.target.value === "" ? null : Number(e.target.value))}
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
                        onChange={(e) => setPinLon(e.target.value === "" ? null : Number(e.target.value))}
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
              {mode === "manual" && (
                <>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-report-language" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Language</label>
              <select
                id="new-report-language"
                name="language"
                value={selectedLanguageOption}
                onChange={(e) => setSelectedLanguageOption(e.target.value)}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              >
                <option value="Auto Detect">Auto Detect</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Romanized Hindi">Romanized Hindi</option>
                <option value="Bengali">Bengali</option>
                <option value="Romanized Bengali">Romanized Bengali</option>
                <option value="Mixed">Mixed</option>
              </select>
              <p className="text-[10px] text-mute mt-1">Detected: {detectedResult}</p>
            </div>
            <div>
              <label htmlFor="new-report-priority" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Priority</label>
              <select
                id="new-report-priority"
                name="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-report-incident-type" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Incident Type (Unknown if blank)</label>
              <input
                id="new-report-incident-type"
                name="incidentType"
                type="text"
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                placeholder="e.g., Flood"
              />
            </div>
            <div>
              <label htmlFor="new-report-location" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Location (Unknown if blank)</label>
              <input
                id="new-report-location"
                name="location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                placeholder="e.g., Patna, Bihar"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-report-affected" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Affected People (Unknown if blank)</label>
              <input
                id="new-report-affected"
                name="affectedPeople"
                type="number"
                min="0"
                step="1"
                value={affectedPeople}
                onChange={(e) => { setAffectedPeople(e.target.value); setAffectedError(""); }}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
              {affectedError && <p className="text-xs text-error mt-1">{affectedError}</p>}
            </div>
            <div>
              <label htmlFor="new-report-trapped" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Trapped People (Unknown if blank)</label>
              <input
                id="new-report-trapped"
                name="trappedPeople"
                type="number"
                min="0"
                step="1"
                value={trappedPeople}
                onChange={(e) => { setTrappedPeople(e.target.value); setTrappedError(""); }}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
              {trappedError && <p className="text-xs text-error mt-1">{trappedError}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="new-report-resource-input" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">Required Resources</label>
            <div className="flex gap-2 mb-2">
              <input
                id="new-report-resource-input"
                name="resourceInput"
                type="text"
                value={resourceInput}
                onChange={(e) => setResourceInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddResource(); } }}
                className="flex-1 bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                placeholder="e.g., Rescue Team"
              />
              <button type="button" onClick={handleAddResource} className="bg-canvas-soft-2 border border-hairline px-3 rounded-sm hover:bg-canvas-soft transition-colors">
                <Plus size={16} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {resources.map(res => (
                <span key={res} className="text-xs bg-canvas-soft-2 text-ink border border-hairline px-2 py-1 rounded-sm flex items-center gap-1">
                  {res}
                  <button type="button" onClick={() => setResources(resources.filter(r => r !== res))}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
                </>
              )}
            </>
          )}
        </form>

        <div className="px-6 py-4 border-t border-hairline flex justify-end gap-3 bg-canvas-soft">
          <button type="button" onClick={handleClose} className="px-4 py-2 text-sm font-medium text-body hover:text-ink transition-colors">
            {bulkResults ? t.commonClose : t.commonCancel}
          </button>
          {!(mode === "bulk" && bulkResults) && (
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-foreground text-background text-sm font-medium px-4 py-2 rounded-sm hover:opacity-90 transition-colors disabled:opacity-50"
            >
              {isSubmitting
                ? t.modalNewProcessingAi
                : mode === "ai"
                ? t.modalNewSubmitAi
                : mode === "bulk"
                ? t.modalNewSubmitBulk
                : t.submitReport}
            </button>
          )}
        </div>
    </AccessibleDialog>
  );
}