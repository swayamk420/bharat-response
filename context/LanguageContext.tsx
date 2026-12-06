"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  TRANSLATIONS,
  UI_LANGUAGE_STORAGE_KEY,
  type UiLanguage,
  type UiTranslations
} from "@/lib/i18n/translations";

interface LanguageContextValue {
  language: UiLanguage;
  setLanguage: (lang: UiLanguage) => void;
  t: UiTranslations;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => {},
  t: TRANSLATIONS.en
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<UiLanguage>("en");

  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
        if (stored === "en" || stored === "hi" || stored === "bn") {
          setLanguageState(stored);
          document.documentElement.lang = stored;
        }
      } catch {
        // Ignore storage access errors
      }
    });
  }, []);

  const setLanguage = (lang: UiLanguage) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, lang);
        document.documentElement.lang = lang;
      } catch {
        // Ignore storage access errors
      }
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: TRANSLATIONS[language]
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
