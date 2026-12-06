"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import type { UiLanguage } from "@/lib/i18n/translations";

const OPTIONS: Array<{ code: UiLanguage; label: string }> = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिन्दी" },
  { code: "bn", label: "বাংলা" }
];

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div
      className="flex items-center rounded-sm border border-hairline bg-canvas-soft-2 p-0.5 text-xs"
      role="group"
      aria-label={t.languageLabel}
    >
      {OPTIONS.map((opt) => {
        const active = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLanguage(opt.code)}
            aria-pressed={active}
            className={
              active
                ? "px-2 py-1 rounded-sm bg-foreground text-background font-medium transition-colors"
                : "px-2 py-1 rounded-sm text-body hover:text-ink transition-colors"
            }
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
