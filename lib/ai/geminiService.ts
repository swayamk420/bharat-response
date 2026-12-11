import { GoogleGenAI, Type } from "@google/genai";
import { GeminiExtraction, GeminiExtractionSchema } from "./schema";
import { evaluatePriorityAndVerification } from "./priorityEngine";
import { maskPiiForModel, sanitizeCitizenMessage } from "../security";
import {
  EXTRACTOR_SYSTEM_INSTRUCTION,
  buildExtractorUserPrompt
} from "./prompts";
import {
  ExtractionEvidence,
  Language,
  Priority,
  ProcessingStatus,
  UrgencyLevel
} from "@/types/emergency";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GEMINI_TIMEOUT_MS = 15000;

/**
 * Structured output returned by `analyzeCitizenReport`, including deterministic priority evaluation and fallback status.
 */
export interface AnalyzedReportPayload {
  reportId: string;
  originalMessage: string;
  detectedLanguage: Language;
  languageConfidence: number;
  incidentType: string | null;
  location: string | null;
  affectedPeople: number | null;
  injuredPeople: number | null;
  trappedPeople: number | null;
  requiredResources: string[];
  urgency: UrgencyLevel;
  priority: Priority;
  priorityExplanation: string;
  confidenceScore: number;
  needsHumanVerification: boolean;
  verificationReasons: string[];
  isContradictory?: boolean;
  isSuspicious?: boolean;
  contradictionOrSuspicionReason?: string | null;
  evidence: ExtractionEvidence[];
  processingStatus: ProcessingStatus;
  processingTimestamp: string;
  processingError: string | null;
}

/**
 * Optional overrides for testing or custom timeouts in `analyzeCitizenReport`.
 */
export interface GeminiServiceOptions {
  apiKey?: string;
  timeoutMs?: number;
  generateFn?: (maskedMessage: string) => Promise<string>;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    detectedLanguage: {
      type: Type.STRING,
      enum: [
        "Hindi",
        "Romanized Hindi",
        "Bengali",
        "Romanized Bengali",
        "English",
        "Mixed Hindi-English",
        "Mixed Bengali-English",
        "Mixed Hindi-Bengali-English",
        "Mixed",
        "Unknown"
      ]
    },
    languageConfidence: { type: Type.NUMBER },
    incidentType: { type: Type.STRING, nullable: true },
    location: { type: Type.STRING, nullable: true },
    affectedPeople: { type: Type.INTEGER, nullable: true },
    injuredPeople: { type: Type.INTEGER, nullable: true },
    trappedPeople: { type: Type.INTEGER, nullable: true },
    requiredResources: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    urgency: {
      type: Type.STRING,
      enum: ["immediate", "high", "moderate", "low", "unknown"]
    },
    aiConfidence: { type: Type.NUMBER },
    isContradictory: { type: Type.BOOLEAN },
    isSuspicious: { type: Type.BOOLEAN },
    contradictionOrSuspicionReason: { type: Type.STRING, nullable: true },
    evidence: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fieldName: { type: Type.STRING },
          extractedValue: { type: Type.STRING, nullable: true },
          supportingText: { type: Type.STRING, nullable: true },
          explanation: { type: Type.STRING }
        },
        required: ["fieldName", "extractedValue", "supportingText", "explanation"]
      }
    }
  },
  required: [
    "detectedLanguage",
    "languageConfidence",
    "incidentType",
    "location",
    "affectedPeople",
    "injuredPeople",
    "trappedPeople",
    "requiredResources",
    "urgency",
    "aiConfidence",
    "isContradictory",
    "isSuspicious",
    "contradictionOrSuspicionReason",
    "evidence"
  ]
};

function buildFallbackPayload(
  reportId: string,
  originalMessage: string,
  status: "failed" | "unavailable",
  errorMessage: string,
  reason: string
): AnalyzedReportPayload {
  return {
    reportId,
    originalMessage,
    detectedLanguage: "Unknown",
    languageConfidence: 0,
    incidentType: null,
    location: null,
    affectedPeople: null,
    injuredPeople: null,
    trappedPeople: null,
    requiredResources: [],
    urgency: "unknown",
    priority: "low",
    priorityExplanation:
      "AI processing unavailable or failed; default low priority assigned pending manual human review.",
    confidenceScore: 0,
    needsHumanVerification: true,
    verificationReasons: [reason],
    isContradictory: false,
    isSuspicious: false,
    contradictionOrSuspicionReason: null,
    evidence: [],
    processingStatus: status,
    processingTimestamp: new Date().toISOString(),
    processingError: errorMessage
  };
}

function classifyApiError(error: unknown): {
  status: "failed" | "unavailable";
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes("timeout") || lower.includes("aborted")) {
    return {
      status: "unavailable",
      message: "Gemini API request timed out. Report preserved for manual review or retry."
    };
  }
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("quota")) {
    return {
      status: "unavailable",
      message: "Gemini API rate limit reached. Please retry shortly."
    };
  }
  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("api key") ||
    lower.includes("permission")
  ) {
    return {
      status: "unavailable",
      message: "Gemini API key is invalid or unauthorized. Check server configuration."
    };
  }
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("enotfound") ||
    lower.includes("econn")
  ) {
    return {
      status: "unavailable",
      message: "Network error reaching Gemini API. Report preserved for manual review."
    };
  }
  return {
    status: "failed",
    message: "Gemini AI processing failed. Report preserved for manual review."
  };
}

/**
 * Extracts structured disaster-response fields from an untrusted citizen message using Gemini + Zod,
 * masking PII before model invocation while preserving `originalMessage` verbatim.
 * Never throws; returns a `failed` or `unavailable` fallback payload on timeout, API, or schema errors.
 *
 * @param rawMessage Untrusted citizen report text.
 * @param reportId Optional external report identifier.
 * @param options Optional API key, timeout override, or mock generator function.
 */
export async function analyzeCitizenReport(
  rawMessage: string,
  reportId = `REP-${Math.floor(1000 + Math.random() * 9000)}`,
  options: GeminiServiceOptions = {}
): Promise<AnalyzedReportPayload> {
  const originalMessage = sanitizeCitizenMessage(rawMessage);
  if (!originalMessage) {
    return buildFallbackPayload(
      reportId,
      "",
      "failed",
      "Citizen report message cannot be empty.",
      "Empty citizen report message."
    );
  }

  const maskedMessage = maskPiiForModel(originalMessage);
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  let rawResponseText: string;

  try {
    if (options.generateFn) {
      rawResponseText = await Promise.race([
        options.generateFn(maskedMessage),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Request timeout")), timeoutMs)
        )
      ]);
    } else {
      const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY)?.trim();
      if (!apiKey) {
        return buildFallbackPayload(
          reportId,
          originalMessage,
          "unavailable",
          "GEMINI_API_KEY is not configured on the server.",
          "AI service unconfigured (missing server GEMINI_API_KEY)."
        );
      }

      const ai = new GoogleGenAI({ apiKey });
      const userPrompt = buildExtractorUserPrompt(maskedMessage);

      const response = await Promise.race([
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: EXTRACTOR_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            temperature: 0.1
          }
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Request timeout")), timeoutMs)
        )
      ]);

      rawResponseText = response.text ?? "";
    }
  } catch (error) {
    const classified = classifyApiError(error);
    return buildFallbackPayload(
      reportId,
      originalMessage,
      classified.status,
      classified.message,
      classified.message
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawResponseText);
  } catch {
    return buildFallbackPayload(
      reportId,
      originalMessage,
      "failed",
      "Gemini returned malformed non-JSON output.",
      "AI output failed JSON parsing — manual verification required."
    );
  }

  const validation = GeminiExtractionSchema.safeParse(parsedJson);
  if (!validation.success) {
    const firstIssue = validation.error.issues[0]?.message || "Schema mismatch";
    return buildFallbackPayload(
      reportId,
      originalMessage,
      "failed",
      `AI output failed Zod validation: ${firstIssue}`,
      "AI output failed schema validation — manual verification required."
    );
  }

  const extraction: GeminiExtraction = validation.data;
  const evaluation = evaluatePriorityAndVerification(extraction);

  return {
    reportId,
    originalMessage,
    detectedLanguage: extraction.detectedLanguage,
    languageConfidence: extraction.languageConfidence,
    incidentType: extraction.incidentType,
    location: extraction.location,
    affectedPeople: extraction.affectedPeople,
    injuredPeople: extraction.injuredPeople,
    trappedPeople: extraction.trappedPeople,
    requiredResources: extraction.requiredResources,
    urgency: extraction.urgency,
    priority: evaluation.priority,
    priorityExplanation: evaluation.priorityExplanation,
    confidenceScore: extraction.aiConfidence,
    needsHumanVerification: evaluation.needsHumanVerification,
    verificationReasons: evaluation.verificationReasons,
    isContradictory: extraction.isContradictory,
    isSuspicious: extraction.isSuspicious,
    contradictionOrSuspicionReason: extraction.contradictionOrSuspicionReason,
    evidence: extraction.evidence,
    processingStatus: "completed",
    processingTimestamp: new Date().toISOString(),
    processingError: null
  };
}
