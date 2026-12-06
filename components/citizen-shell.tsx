"use client";

import React from "react";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Sun, Moon } from "lucide-react";

/**
 * Isolated public Citizen Portal shell.
 * Contains NO operator navigation, NO notifications, NO operational stats,
 * and NO EmergencyProvider data fetching.
 */
export function CitizenShell({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas-soft">
      <header className="flex h-16 w-full items-center justify-between border-b border-hairline bg-canvas px-4 sm:px-6 sticky top-0 z-50">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-sm bg-primary flex items-center justify-center text-white font-bold text-sm">
            BR
          </div>
          <div>
            <span className="text-base sm:text-lg font-semibold tracking-tight text-ink uppercase block leading-none">
              Bharat Response
            </span>
            <span className="text-[10px] font-mono text-mute uppercase tracking-wider">
              {t.citizenPortalSubtitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            className="p-2 text-body hover:bg-canvas-soft-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ink"
          >
            {theme === "light" ? <Moon size={20} /> : <Sun size={20} />}
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 md:p-8">
        <div className="mx-auto max-w-3xl">{children}</div>
      </main>

      <footer className="border-t border-hairline bg-canvas px-4 py-3 text-center text-[11px] text-mute">
        {t.prototypeDisclaimer ||
          "Bharat Response is an experimental disaster-response decision-support prototype. It is not an official emergency service."}
      </footer>
    </div>
  );
}
