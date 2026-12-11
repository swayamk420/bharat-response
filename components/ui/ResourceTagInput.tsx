"use client";

import React, { useState } from "react";
import { Plus, X } from "lucide-react";

interface ResourceTagInputProps {
  id: string;
  label: string;
  placeholder?: string;
  resources: string[];
  onChange: (next: string[]) => void;
  addAriaLabel?: string;
  labelClassName?: string;
  inputClassName?: string;
  addButtonClassName?: string;
}

export function ResourceTagInput({
  id,
  label,
  placeholder,
  resources,
  onChange,
  addAriaLabel = "Add resource",
  labelClassName = "block text-xs font-medium text-mute uppercase tracking-wider mb-1",
  inputClassName = "flex-1 bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink",
  addButtonClassName = "bg-canvas-soft-2 border border-hairline px-3 rounded-sm hover:bg-canvas-soft transition-colors"
}: ResourceTagInputProps) {
  const [resourceInput, setResourceInput] = useState("");

  const handleAddResource = () => {
    const trimmed = resourceInput.trim();
    if (trimmed && !resources.includes(trimmed)) {
      onChange([...resources, trimmed]);
      setResourceInput("");
    }
  };

  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="flex gap-2 mb-2">
        <input
          id={id}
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
          className={inputClassName}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={handleAddResource}
          className={addButtonClassName}
          aria-label={addAriaLabel}
        >
          <Plus size={16} />
        </button>
      </div>
      {resources.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {resources.map((res) => (
            <span
              key={res}
              className="text-xs bg-canvas-soft-2 text-ink border border-hairline px-2 py-1 rounded-sm flex items-center gap-1"
            >
              {res}
              <button
                type="button"
                onClick={() => onChange(resources.filter((r) => r !== res))}
                aria-label={`Remove ${res}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
