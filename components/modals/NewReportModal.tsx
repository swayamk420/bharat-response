"use client";

import React, { useState } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { Report, Language } from "@/types/emergency";
import { X, Sparkles, Layers, FileEdit } from "lucide-react";
import { detectLanguage } from "@/lib/languageDetector";
import { parseNonNegativeInt } from "@/lib/validation/incidentSchemas";
import { cn } from "@/lib/utils";
import { AccessibleDialog } from "../ui/AccessibleDialog";
import { LocationPinSection } from "./new-report/LocationPinSection";
import { BulkReportSection } from "./new-report/BulkReportSection";
import { ManualReportFields } from "./new-report/ManualReportFields";

interface NewReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Operator modal for creating a report via AI extraction, bulk batch, or manual entry.
 */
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
  const [resources, setResources] = useState<string[]>([]);

  if (!isOpen) return null;

  const detectedResult =
    selectedLanguageOption === "Auto Detect"
      ? detectLanguage(message)
      : (selectedLanguageOption as Language);

  const resetFormFields = () => {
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
        resetFormFields();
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

    const affected = parseNonNegativeInt(affectedPeople);
    const trapped = parseNonNegativeInt(trappedPeople);
    if (affected.error) {
      setAffectedError(affected.error);
      return;
    }
    if (trapped.error) {
      setTrappedError(trapped.error);
      return;
    }

    addReport({
      originalMessage: message,
      detectedLanguage: detectedResult,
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
    });
    onClose();
    resetFormFields();
  };

  const handleClose = () => {
    setBulkResults(null);
    setSubmitError("");
    setIsSubmitting(false);
    onClose();
  };

  const switchMode = (nextMode: "ai" | "bulk" | "manual") => {
    setMode(nextMode);
    setBulkResults(null);
    setSubmitError("");
  };

  return (
    <AccessibleDialog
      isOpen={isOpen}
      onClose={handleClose}
      labelledBy="new-report-modal-title"
      panelClassName="bg-canvas w-full max-w-2xl rounded-md border border-hairline shadow-xl flex flex-col max-h-[90vh] overflow-hidden focus:outline-none"
    >
      <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
        <h2 id="new-report-modal-title" className="text-lg font-semibold text-ink">
          {t.modalNewTitle}
        </h2>
        <button
          type="button"
          onClick={handleClose}
          aria-label={t.commonClose}
          className="text-mute hover:text-ink transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      <form
        id="new-report-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-6 space-y-4"
      >
        <div className="flex gap-2 border-b border-hairline pb-3">
          <button
            type="button"
            onClick={() => switchMode("ai")}
            className={cn(
              "px-3 py-1.5 rounded-sm text-xs font-medium flex items-center gap-1.5 transition-colors",
              mode === "ai" ? "bg-foreground text-background" : "bg-canvas-soft-2 text-body hover:text-ink"
            )}
          >
            <Sparkles size={14} /> {t.modalNewTabAi}
          </button>
          <button
            type="button"
            onClick={() => switchMode("bulk")}
            className={cn(
              "px-3 py-1.5 rounded-sm text-xs font-medium flex items-center gap-1.5 transition-colors",
              mode === "bulk" ? "bg-foreground text-background" : "bg-canvas-soft-2 text-body hover:text-ink"
            )}
          >
            <Layers size={14} /> {t.modalNewTabBulk}
          </button>
          <button
            type="button"
            onClick={() => switchMode("manual")}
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
          <BulkReportSection
            bulkText={bulkText}
            onBulkTextChange={setBulkText}
            isSubmitting={isSubmitting}
            bulkResults={bulkResults}
          />
        ) : (
          <>
            <div>
              <label
                htmlFor="new-report-message"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
              >
                {t.modalNewOriginalMessageLabel}
              </label>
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
              {mode === "ai" && <p className="text-[11px] text-mute mt-1">{t.modalNewAiHint}</p>}
            </div>

            <LocationPinSection
              mode={mode}
              location={location}
              onLocationChange={setLocation}
              pinLat={pinLat}
              pinLon={pinLon}
              onPinChange={(lat, lon) => {
                setPinLat(lat);
                setPinLon(lon);
              }}
              showMapPicker={showMapPicker}
              onToggleMapPicker={() => setShowMapPicker((s) => !s)}
              onOpenMapPicker={() => setShowMapPicker(true)}
              geoMessage={geoMessage}
              onGeoMessageChange={setGeoMessage}
            />

            {mode === "manual" && (
              <ManualReportFields
                selectedLanguageOption={selectedLanguageOption}
                onLanguageChange={setSelectedLanguageOption}
                detectedResult={detectedResult}
                priority={priority}
                onPriorityChange={setPriority}
                incidentType={incidentType}
                onIncidentTypeChange={setIncidentType}
                location={location}
                onLocationChange={setLocation}
                affectedPeople={affectedPeople}
                onAffectedPeopleChange={(val) => {
                  setAffectedPeople(val);
                  setAffectedError("");
                }}
                affectedError={affectedError}
                trappedPeople={trappedPeople}
                onTrappedPeopleChange={(val) => {
                  setTrappedPeople(val);
                  setTrappedError("");
                }}
                trappedError={trappedError}
                resources={resources}
                onResourcesChange={setResources}
              />
            )}
          </>
        )}
      </form>

      <div className="px-6 py-4 border-t border-hairline flex justify-end gap-3 bg-canvas-soft">
        <button
          type="button"
          onClick={handleClose}
          className="px-4 py-2 text-sm font-medium text-body hover:text-ink transition-colors"
        >
          {bulkResults ? t.commonClose : t.commonCancel}
        </button>
        {!(mode === "bulk" && bulkResults) && (
          <button
            type="submit"
            form="new-report-form"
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
