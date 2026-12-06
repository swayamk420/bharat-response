import { TRANSLATIONS, type UiLanguage } from "../i18n/translations";

export type VoiceLanguageCode = "en-IN" | "hi-IN" | "bn-IN";

export interface BrowserSpeechRecognitionResultItem {
  transcript: string;
}

export interface BrowserSpeechRecognitionResult {
  isFinal?: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionResultItem | undefined;
}

export interface BrowserSpeechRecognitionEvent {
  resultIndex?: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

export interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

export function uiLangToSpeechLang(lang: UiLanguage): VoiceLanguageCode {
  if (lang === "hi") return "hi-IN";
  if (lang === "bn") return "bn-IN";
  return "en-IN";
}

export function getSpeechRecognitionConstructor(
  win: unknown = typeof window !== "undefined" ? window : undefined
): SpeechRecognitionCtor | null {
  if (!win || typeof win !== "object") return null;
  const record = win as Record<string, unknown>;
  const ctor = record.SpeechRecognition ?? record.webkitSpeechRecognition;
  return typeof ctor === "function" ? (ctor as SpeechRecognitionCtor) : null;
}

export function classifySpeechError(errorCode: string, uiLang: UiLanguage): string {
  const t = TRANSLATIONS[uiLang];
  if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
    return t.voiceDenied;
  }
  if (errorCode === "no-speech") {
    return t.voiceNoSpeech;
  }
  return t.voiceError;
}

export function appendTranscriptSafely(existingText: string, addition: string): string {
  const cleanAdd = addition.trim();
  if (!cleanAdd) return existingText;
  const trimmedExisting = existingText.trimEnd();
  if (!trimmedExisting) return cleanAdd;
  return `${trimmedExisting} ${cleanAdd}`;
}

export interface SpeechSessionTracker {
  processResultEvent: (event: BrowserSpeechRecognitionEvent) => {
    newlyCommitted: string;
    interimPreview: string;
  };
  reset: () => void;
}

/**
 * Tracks committed result indices within a single Web Speech API session
 * so interim updates and repeated final result events never duplicate text.
 */
export function createSpeechSessionTracker(): SpeechSessionTracker {
  const committedIndices = new Set<number>();

  return {
    processResultEvent(event: BrowserSpeechRecognitionEvent) {
      const results = event.results;
      if (!results || typeof results.length !== "number") {
        return { newlyCommitted: "", interimPreview: "" };
      }

      const startIndex =
        typeof event.resultIndex === "number" && event.resultIndex >= 0
          ? event.resultIndex
          : 0;

      const committedParts: string[] = [];
      const interimParts: string[] = [];

      for (let i = startIndex; i < results.length; i += 1) {
        const result = results[i];
        const transcript = result?.[0]?.transcript?.trim() || "";
        if (!transcript) continue;

        if (result?.isFinal === false) {
          interimParts.push(transcript);
          continue;
        }

        if (committedIndices.has(i)) {
          continue;
        }
        committedIndices.add(i);
        committedParts.push(transcript);
      }

      return {
        newlyCommitted: committedParts.join(" ").trim(),
        interimPreview: interimParts.join(" ").trim()
      };
    },
    reset() {
      committedIndices.clear();
    }
  };
}
