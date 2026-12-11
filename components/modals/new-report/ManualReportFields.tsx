"use client";

import React from "react";
import type { Language } from "@/types/emergency";
import { ResourceTagInput } from "@/components/ui/ResourceTagInput";

interface ManualReportFieldsProps {
  selectedLanguageOption: string;
  onLanguageChange: (val: string) => void;
  detectedResult: Language;
  priority: string;
  onPriorityChange: (val: string) => void;
  incidentType: string;
  onIncidentTypeChange: (val: string) => void;
  location: string;
  onLocationChange: (val: string) => void;
  affectedPeople: string;
  onAffectedPeopleChange: (val: string) => void;
  affectedError: string;
  trappedPeople: string;
  onTrappedPeopleChange: (val: string) => void;
  trappedError: string;
  resources: string[];
  onResourcesChange: (next: string[]) => void;
}

/**
 * Manual-entry structured fields for NewReportModal when bypassing AI extraction.
 */
export function ManualReportFields({
  selectedLanguageOption,
  onLanguageChange,
  detectedResult,
  priority,
  onPriorityChange,
  incidentType,
  onIncidentTypeChange,
  location,
  onLocationChange,
  affectedPeople,
  onAffectedPeopleChange,
  affectedError,
  trappedPeople,
  onTrappedPeopleChange,
  trappedError,
  resources,
  onResourcesChange
}: ManualReportFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="new-report-language"
            className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
          >
            Language
          </label>
          <select
            id="new-report-language"
            name="language"
            value={selectedLanguageOption}
            onChange={(e) => onLanguageChange(e.target.value)}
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
          <label
            htmlFor="new-report-priority"
            className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
          >
            Priority
          </label>
          <select
            id="new-report-priority"
            name="priority"
            value={priority}
            onChange={(e) => onPriorityChange(e.target.value)}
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
          <label
            htmlFor="new-report-incident-type"
            className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
          >
            Incident Type (Unknown if blank)
          </label>
          <input
            id="new-report-incident-type"
            name="incidentType"
            type="text"
            value={incidentType}
            onChange={(e) => onIncidentTypeChange(e.target.value)}
            className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
            placeholder="e.g., Flood"
          />
        </div>
        <div>
          <label
            htmlFor="new-report-location"
            className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
          >
            Location (Unknown if blank)
          </label>
          <input
            id="new-report-location"
            name="location"
            type="text"
            value={location}
            onChange={(e) => onLocationChange(e.target.value)}
            className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
            placeholder="e.g., Patna, Bihar"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="new-report-affected"
            className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
          >
            Affected People (Unknown if blank)
          </label>
          <input
            id="new-report-affected"
            name="affectedPeople"
            type="number"
            min="0"
            step="1"
            value={affectedPeople}
            onChange={(e) => onAffectedPeopleChange(e.target.value)}
            className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
          />
          {affectedError && <p className="text-xs text-error mt-1">{affectedError}</p>}
        </div>
        <div>
          <label
            htmlFor="new-report-trapped"
            className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
          >
            Trapped People (Unknown if blank)
          </label>
          <input
            id="new-report-trapped"
            name="trappedPeople"
            type="number"
            min="0"
            step="1"
            value={trappedPeople}
            onChange={(e) => onTrappedPeopleChange(e.target.value)}
            className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
          />
          {trappedError && <p className="text-xs text-error mt-1">{trappedError}</p>}
        </div>
      </div>

      <ResourceTagInput
        id="new-report-resource-input"
        label="Required Resources"
        placeholder="e.g., Rescue Team"
        resources={resources}
        onChange={onResourcesChange}
      />
    </>
  );
}
