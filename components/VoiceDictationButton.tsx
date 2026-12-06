"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, RotateCcw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  classifySpeechError,
  createSpeechSessionTracker,
  getSpeechRecognitionConstructor,
  uiLangToSpeechLang,
  type BrowserSpeechRecognition,
  type VoiceLanguageCode
} from "@/lib/voice/speechRecognition";

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  onClear?: () => void;
  disabled?: boolean;
}

export function VoiceDictationButton({
  onTranscript,
  onClear,
  disabled = false
}: VoiceDictationButtonProps) {
  const { language, t } = useLanguage();
  const [speechLangOverride, setSpeechLangOverride] =
    useState<VoiceLanguageCode | null>(null);
  const speechLang = speechLangOverride ?? uiLangToSpeechLang(language);
  const [isListening, setIsListening] = useState(false);
  const [interimPreview, setInterimPreview] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isActiveRef = useRef(false);
  const trackerRef = useRef(createSpeechSessionTracker());

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopActiveSession = () => {
    isActiveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
    setInterimPreview("");
  };

  const handleClear = () => {
    stopActiveSession();
    trackerRef.current.reset();
    setStatusMessage(null);
    setInterimPreview("");
    onClear?.();
  };

  const handleToggle = () => {
    if (disabled) return;

    if (isListening || isActiveRef.current) {
      stopActiveSession();
      setStatusMessage(null);
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setStatusMessage({ type: "error", text: t.voiceUnsupported });
      return;
    }

    try {
      trackerRef.current.reset();
      const recognition = new Ctor();
      recognition.lang = speechLang;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        if (!isActiveRef.current) return;
        const { newlyCommitted, interimPreview: preview } =
          trackerRef.current.processResultEvent(event);
        setInterimPreview(preview);
        if (newlyCommitted) {
          onTranscript(newlyCommitted);
          setStatusMessage(null);
        }
      };

      recognition.onerror = (event) => {
        isActiveRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        setInterimPreview("");
        setStatusMessage({
          type: "error",
          text: classifySpeechError(event.error, language)
        });
      };

      recognition.onend = () => {
        isActiveRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        setInterimPreview("");
      };

      recognitionRef.current = recognition;
      isActiveRef.current = true;
      setInterimPreview("");
      setStatusMessage({ type: "info", text: t.voiceListening });
      setIsListening(true);
      recognition.start();
    } catch {
      isActiveRef.current = false;
      recognitionRef.current = null;
      setIsListening(false);
      setInterimPreview("");
      setStatusMessage({ type: "error", text: t.voiceError });
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <select
          id="voice-recognition-language"
          name="voiceLanguage"
          aria-label={t.voiceSelectLanguageLabel}
          value={speechLang}
          onChange={(e) => setSpeechLangOverride(e.target.value as VoiceLanguageCode)}
          disabled={isListening || disabled}
          className="bg-canvas-soft-2 border border-hairline rounded-sm px-2 py-1 text-xs text-ink"
        >
          <option value="en-IN">English (en-IN)</option>
          <option value="hi-IN">हिन्दी (hi-IN)</option>
          <option value="bn-IN">বাংলা (bn-IN)</option>
        </select>
        <button
          type="button"
          onClick={handleToggle}
          disabled={disabled}
          className={
            isListening
              ? "px-2.5 py-1 rounded-sm bg-error text-white text-xs font-medium flex items-center gap-1.5"
              : "px-2.5 py-1 rounded-sm bg-canvas-soft-2 border border-hairline text-xs font-medium text-ink hover:bg-canvas flex items-center gap-1.5"
          }
        >
          {isListening ? <MicOff size={13} /> : <Mic size={13} />}
          {isListening ? t.voiceStop : t.voiceStart}
        </button>
        {onClear && (
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            className="px-2 py-1 rounded-sm bg-canvas-soft-2 border border-hairline text-xs text-body hover:text-ink flex items-center gap-1"
          >
            <RotateCcw size={12} />
            {t.clearBtn}
          </button>
        )}
      </div>
      <p className="text-[11px] text-mute">{t.voiceDisclaimer}</p>
      {interimPreview && (
        <p className="text-xs italic text-mute" aria-live="polite">
          {interimPreview}
        </p>
      )}
      {statusMessage && (
        <p
          role="status"
          className={
            statusMessage.type === "error"
              ? "text-xs text-error"
              : "text-xs text-body"
          }
        >
          {statusMessage.text}
        </p>
      )}
    </div>
  );
}
